const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();
const cronService = require('./services/cronService');

const app = express();
const server = http.createServer(app);

// CORS configuration for multiple origins
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
  : ['http://localhost:3000', 'http://192.168.1.5:3000'];

// Initialize Socket.io with restricted CORS origins
const io = socketIo(server, {
  cors: {
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (corsOrigins.indexOf(origin) !== -1) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT'],
    credentials: true
  }
});
app.set('io', io);

// Trust proxy for rate limiting behind load balancers/proxies
app.set('trust proxy', 1);

// Import routes
const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');
const restaurantRoutes = require('./routes/restaurants');
const orderRoutes = require('./routes/orders');
const vendorRoutes = require('./routes/vendors');
const deliveryRoutes = require('./routes/delivery');
const adminRoutes = require('./routes/admin');
const pushNotificationRoutes = require('./routes/pushNotifications');
const foodRoutes = require('./routes/foods');
const configRoutes = require('./routes/config');
const groceryRoutes = require('./routes/grocery');
const zoneRoutes = require('./routes/zones');
const bannerRoutes = require('./routes/banners');

// Middleware
app.use(helmet());
app.use(morgan('combined'));

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    if (corsOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

// IP Blocklist
const blockedIPs = ['47.15.9.230', '144.16.223.143', '47.9.95.192', '47.9.77.229', '223.184.244.227'];
app.use((req, res, next) => {
  const clientIP = req.ip || req.connection.remoteAddress;
  if (clientIP && (blockedIPs.includes(clientIP) || blockedIPs.some(ip => clientIP.includes(ip)))) {
    console.warn(`[IP_BLOCK] 🚫 Blocked request from: ${clientIP} → ${req.method} ${req.path}`);
    return res.status(403).json({ success: false, message: 'Access denied: Suspicious activity detected.' });
  }
  next();
});

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 5000, // generous limit for mobile app operations
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
  skip: (req) => {
    // Skip rate limiting for localhost and RFC1918 private LAN testing
    const rawIp = (req.ip || req.connection?.remoteAddress || '').replace(/^::ffff:/, '');
    return (
      rawIp === '127.0.0.1' ||
      rawIp === '::1' ||
      rawIp.startsWith('192.168.') ||
      rawIp.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(rawIp)
    );
  }
});
app.use('/api/', limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoints
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Gaon Zaika API is running',
    timestamp: new Date().toISOString()
  });
});

// API health check endpoint (for mobile app)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Gaon Zaika API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Root endpoint - API information
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Gaon Zaika API',
    version: '1.0.0',
    description: 'Village Food Delivery API - Connecting rural restaurants with customers',
    status: 'Active',
    environment: process.env.NODE_ENV || 'development',
    endpoints: {
      health: {
        url: '/health',
        method: 'GET',
        description: 'API health check'
      },
      auth: {
        url: '/api/auth',
        methods: ['POST'],
        description: 'Authentication endpoints for customers, vendors, delivery, and admin'
      },
      customers: {
        url: '/api/customers',
        methods: ['GET', 'PATCH'],
        description: 'Customer profile and preferences management'
      },
      restaurants: {
        url: '/api/restaurants',
        methods: ['GET'],
        description: 'Restaurant listings and menu information'
      },
      orders: {
        url: '/api/orders',
        methods: ['GET', 'POST', 'PATCH'],
        description: 'Order management and tracking'
      },
      vendors: {
        url: '/api/vendor',
        methods: ['GET', 'PATCH'],
        description: 'Vendor dashboard and restaurant management'
      },
      delivery: {
        url: '/api/delivery',
        methods: ['GET', 'PATCH'],
        description: 'Delivery person management and order assignment'
      },
      admin: {
        url: '/api/admin',
        methods: ['GET'],
        description: 'Admin dashboard and system management'
      },
      pushNotifications: {
        url: '/api/push-notifications',
        methods: ['POST'],
        description: 'Push notification management'
      },
      foods: {
        url: '/api/foods',
        methods: ['GET'],
        description: 'Food browsing by categories, search, and restaurant listings'
      }
    },
    documentation: 'This is a mobile app backend API. Use the Gaon Zaika mobile app to interact with the platform.',
    support: {
      email: 'gaonzaika@gmail.com',
      phone: '8182838680',
      whatsapp: '8182838680'
    },
    timestamp: new Date().toISOString()
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/push-notifications', pushNotificationRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/config', configRoutes);
app.use('/api/grocery', groceryRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/zones', zoneRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// MongoDB connection
const connectDB = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is required');
    }
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);

    // Create default admin if not exists
    const Admin = require('./models/Admin');
    await Admin.createDefaultAdmin();

    // Seed sample data for testing
    // if (process.env.NODE_ENV === 'development') {
    //   const seedData = require('./seedData');
    //   await seedData();
    // }

  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

// Socket.IO authentication & room handling
const jwt = require('jsonwebtoken');
const Order = require('./models/Order');
const Restaurant = require('./models/Restaurant');
const Customer = require('./models/Customer');
const DeliveryPerson = require('./models/DeliveryPerson');

io.use((socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) {
      return next(new Error('Authentication token required'));
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded;
    return next();
  } catch (err) {
    return next(new Error('Invalid authentication token'));
  }
});

io.on('connection', (socket) => {
  const { id: userId, role } = socket.user || {};
  const isAdmin = ['admin', 'super_admin', 'moderator'].includes(role);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`🔌 Client connected: ${socket.id} (${role})`);
  }

  socket.on('join_order', async (orderId) => {
    try {
      if (!orderId) return;
      const query = mongoose.Types.ObjectId.isValid(orderId)
        ? { $or: [{ _id: orderId }, { orderId: String(orderId) }] }
        : { orderId: String(orderId) };
      const order = await Order.findOne(query).select('_id orderId restaurantId vendorId deliveryPersonId customerInfo');
      if (!order) return;

      let allowed = isAdmin;
      if (!allowed && role === 'delivery') {
        allowed = order.deliveryPersonId && order.deliveryPersonId.toString() === userId;
      } else if (!allowed && role === 'vendor') {
        if (order.vendorId && order.vendorId.toString() === userId) allowed = true;
        else if (order.restaurantId) {
          allowed = Boolean(await Restaurant.exists({ _id: order.restaurantId, vendorId: userId }));
        }
      } else if (!allowed && role === 'customer') {
        const cust = await Customer.findById(userId).select('email phone').lean();
        if (cust) {
          allowed =
            (cust.email && order.customerInfo?.email === cust.email) ||
            (cust.phone && order.customerInfo?.phone === cust.phone);
        }
      }

      if (allowed) {
        socket.join(`order_${order._id}`);
        socket.join(`order_${order.orderId}`);
      }
    } catch {}
  });

  socket.on('leave_order', (orderId) => {
    if (!orderId) return;
    socket.leave(`order_${orderId}`);
  });

  socket.on('join_vendor', (vendorId) => {
    if (!vendorId) return;
    if (isAdmin || (role === 'vendor' && String(vendorId) === String(userId))) {
      socket.join(`vendor_${vendorId}`);
    }
  });

  socket.on('join_delivery', async () => {
    if (role === 'delivery' || isAdmin) {
      if (isAdmin) {
        socket.join('delivery_orders');
        return;
      }
      socket.join(`delivery_${userId}`);
      try {
        const rider = await DeliveryPerson.findById(userId).select('zoneId').lean();
        if (rider?.zoneId) {
          socket.join(`zone_${rider.zoneId}_delivery`);
        } else {
          // Legacy fallback for riders not yet assigned to a zone
          socket.join('delivery_orders');
        }
      } catch {
        socket.join('delivery_orders');
      }
    }
  });

  socket.on('disconnect', () => {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`Client disconnected: ${socket.id}`);
    }
  });
});

// Start server
const PORT = process.env.PORT || 3000;
const startServer = async () => {
  await connectDB();
  cronService.start();
  server.listen(PORT, () => {
    console.log(`🚀 Gaon Zaika API server running on port ${PORT}`);
    console.log(`📱 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 Health check: http://localhost:${PORT}/health`);
    console.log(`🔐 Auth routes: http://localhost:${PORT}/api/auth`);
    console.log(`👤 Customer routes: http://localhost:${PORT}/api/customers`);
  });
};

startServer();

module.exports = { app, server };
// Trigger restart
