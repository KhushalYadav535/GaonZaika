const express = require('express');
const router = express.Router();
const DeliveryPerson = require('../models/DeliveryPerson');
const Order = require('../models/Order');
const { body, validationResult } = require('express-validator');
const { sendOTP } = require('../utils/emailService');
const { verifyToken, getUser, requireDelivery, requireAdmin } = require('../middleware/auth');

// Delivery person login is now handled by authController
// This route is removed to avoid conflicts

// Dedicated aggregated stats endpoint for delivery partner home screen
router.get('/:id/stats', verifyToken, getUser, requireDelivery, async (req, res) => {
  try {
    if (req.params.id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized to view these stats' });
    }
    const deliveryPerson = req.userDetails;
    const commissionRate = typeof deliveryPerson?.commission === 'number' ? deliveryPerson.commission : 10;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [statsResult] = await Order.aggregate([
      {
        $match: {
          deliveryPersonId: new (require('mongoose').Types.ObjectId)(req.params.id),
          isActive: true,
        },
      },
      {
        $group: {
          _id: null,
          pendingDeliveries: {
            $sum: {
              $cond: [{ $in: ['$status', ['Accepted', 'Preparing', 'Ready for Delivery', 'Out for Delivery', 'Arriving Soon']] }, 1, 0],
            },
          },
          completedDeliveries: {
            $sum: { $cond: [{ $eq: ['$status', 'Delivered'] }, 1, 0] },
          },
          todayDeliveries: {
            $sum: { $cond: [{ $gte: ['$createdAt', today] }, 1, 0] },
          },
          todayCompletedAmount: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$status', 'Delivered'] }, { $gte: ['$createdAt', today] }] },
                '$totalAmount',
                0,
              ],
            },
          },
          totalCompletedAmount: {
            $sum: { $cond: [{ $eq: ['$status', 'Delivered'] }, '$totalAmount', 0] },
          },
        },
      },
    ]);

    const s = statsResult || {
      pendingDeliveries: 0,
      completedDeliveries: 0,
      todayDeliveries: 0,
      todayCompletedAmount: 0,
      totalCompletedAmount: 0,
    };

    res.json({
      success: true,
      data: {
        todayDeliveries: s.todayDeliveries,
        pendingDeliveries: s.pendingDeliveries,
        completedDeliveries: s.completedDeliveries,
        earningsToday: Math.round((s.todayCompletedAmount * commissionRate) / 100),
        totalEarnings: Math.round((s.totalCompletedAmount * commissionRate) / 100),
        commissionRate,
      },
    });
  } catch (error) {
    console.error('Error fetching delivery stats:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch stats' });
  }
});

// Get delivery person orders (delivery partner self only)
router.get('/:id/orders', verifyToken, getUser, requireDelivery, async (req, res) => {
  try {
    if (req.params.id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized to view these orders' });
    }
    const { status, limit = 20, page = 1 } = req.query;
    
    let query = { 
      deliveryPersonId: req.params.id,
      isActive: true 
    };
    
    if (status) {
      query.status = status;
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const orders = await Order.find(query)
      .populate('restaurantId', 'name cuisine address')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);
    
    const total = await Order.countDocuments(query);
    
    res.json({
      success: true,
      data: orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
    
  } catch (error) {
    console.error('Error fetching delivery orders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders'
    });
  }
});

// Update delivery person location (delivery partner self only)
router.patch('/:id/location', [
  verifyToken,
  getUser,
  requireDelivery,
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required')
], async (req, res) => {
  try {
    if (req.params.id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this location' });
    }
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { latitude, longitude } = req.body;
    const deliveryPerson = await DeliveryPerson.findById(req.params.id);
    
    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }
    
    await deliveryPerson.updateLocation(latitude, longitude);

    // Broadcast live rider GPS coordinates to active assigned order rooms
    try {
      const io = req.app.get('io');
      if (io) {
        const activeOrders = await Order.find({
          deliveryPersonId: deliveryPerson._id,
          status: { $in: ['Accepted', 'Preparing', 'Ready for Delivery', 'Out for Delivery', 'Arriving Soon'] },
        }).select('_id orderId').lean();
        const payload = {
          deliveryPersonId: String(deliveryPerson._id),
          latitude: Number(latitude),
          longitude: Number(longitude),
          updatedAt: new Date().toISOString(),
        };
        activeOrders.forEach((o) => {
          io.to(`order_${o._id}`).emit('deliveryLocationUpdated', { ...payload, orderId: o.orderId, orderMongoId: String(o._id) });
          io.to(`order_${o.orderId}`).emit('deliveryLocationUpdated', { ...payload, orderId: o.orderId, orderMongoId: String(o._id) });
        });
      }
    } catch {}
    
    res.json({
      success: true,
      message: 'Location updated successfully'
    });
    
  } catch (error) {
    console.error('Error updating location:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update location'
    });
  }
});

// Update delivery person availability (delivery partner self only)
router.patch('/:id/availability', [
  verifyToken,
  getUser,
  requireDelivery,
  body('isAvailable').isBoolean().withMessage('isAvailable must be boolean')
], async (req, res) => {
  try {
    if (req.params.id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized to update availability' });
    }
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { isAvailable } = req.body;
    const deliveryPerson = await DeliveryPerson.findById(req.params.id);
    
    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }
    
    await deliveryPerson.updateAvailability(isAvailable);
    
    res.json({
      success: true,
      message: 'Availability updated successfully'
    });
    
  } catch (error) {
    console.error('Error updating availability:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update availability'
    });
  }
});

// Generate and send OTP for delivery (assigned delivery partner only)
router.post('/:orderId/generate-otp', verifyToken, getUser, requireDelivery, async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.deliveryPersonId || order.deliveryPersonId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized for this order' });
    }
    
    if (order.status !== 'Out for Delivery') {
      return res.status(400).json({ 
        success: false, 
        message: 'Order is not out for delivery yet' 
      });
    }
    
    if (!order.customerInfo.email) {
      return res.status(400).json({ 
        success: false, 
        message: 'Customer email not found' 
      });
    }
    
    // Generate OTP (never log plaintext OTP)
    await order.generateOTP();
    
    // Send OTP email to customer
    console.log('Sending OTP email to:', order.customerInfo.email);
    const emailSent = await sendOTP(
      order.customerInfo.email, 
      order.otp.code, 
      order.orderId
    );
    
    if (!emailSent) {
      console.log('Failed to send OTP email');
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to send OTP email' 
      });
    }
    
    console.log('OTP email sent successfully');
    res.json({ 
      success: true, 
      message: 'OTP generated and sent to customer email',
      orderId: order.orderId
    });
    
  } catch (error) {
    console.error('Error generating OTP:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to generate OTP',
      error: error.message 
    });
  }
});

// OTP verification for delivery completion
const { sendOrderStatusUpdate } = require('../utils/emailService');

router.post('/:orderId/verify-otp', verifyToken, getUser, requireDelivery, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { otp } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.deliveryPersonId || order.deliveryPersonId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized for this order' });
    }
    
    if (!order.otp || !order.otp.code) {
      return res.status(400).json({ success: false, message: 'No OTP set for this order' });
    }
    
    // Verify OTP using the Order model method
    const isValidOTP = order.verifyOTP(otp);
    if (!isValidOTP) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }
    
    // Mark order as delivered
    order.status = 'Delivered';
    order.actualDeliveryTime = new Date();
    await order.save();

    try {
      const io = req.app.get('io');
      if (io) {
        const payload = { orderId: order.orderId, orderMongoId: String(order._id), status: 'Delivered', updatedAt: new Date().toISOString() };
        io.to(`order_${order._id}`).emit('orderStatusUpdated', payload);
        io.to(`order_${order.orderId}`).emit('orderStatusUpdated', payload);
      }
    } catch {}

    // Award 1 Zaika Coin to the customer
    if (order.customerInfo && order.customerInfo.email) {
      const Customer = require('../models/Customer');
      await Customer.findOneAndUpdate(
        { email: order.customerInfo.email },
        { $inc: { zaikaCoins: 1 } }
      );
    }

    res.json({ 
      success: true, 
      message: 'OTP verified successfully, order marked as delivered',
      orderId: order.orderId,
      deliveryTime: order.actualDeliveryTime
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(500).json({ success: false, message: 'OTP verification failed' });
  }
});

// Test email service (admin only)
router.post('/test-email', verifyToken, getUser, requireAdmin, async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email is required' 
      });
    }
    
    console.log('Testing email service with:', email);
    const emailSent = await sendOTP(email, '1234', 'TEST123');
    
    if (emailSent) {
      res.json({ 
        success: true, 
        message: 'Test email sent successfully' 
      });
    } else {
      res.status(500).json({ 
        success: false, 
        message: 'Failed to send test email' 
      });
    }
    
  } catch (error) {
    console.error('Error sending test email:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to send test email',
      error: error.message 
    });
  }
});

// Resend OTP if expired or not received (assigned delivery partner only)
router.post('/:orderId/resend-otp', verifyToken, getUser, requireDelivery, async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findById(orderId);
    
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.deliveryPersonId || order.deliveryPersonId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized for this order' });
    }
    
    if (order.status !== 'Out for Delivery') {
      return res.status(400).json({ 
        success: false, 
        message: 'Order is not out for delivery yet' 
      });
    }
    
    if (!order.customerInfo.email) {
      return res.status(400).json({ 
        success: false, 
        message: 'Customer email not found' 
      });
    }
    
    // Check if OTP is expired
    if (order.otp && order.otp.expiresAt && new Date() > order.otp.expiresAt) {
      // Generate new OTP
      await order.generateOTP();
    } else if (!order.otp || !order.otp.code) {
      // Generate OTP if not exists
      await order.generateOTP();
    } else {
      return res.status(400).json({ 
        success: false, 
        message: 'OTP is still valid. Please wait before requesting a new one.' 
      });
    }
    
    // Send OTP email to customer
    const emailSent = await sendOTP(
      order.customerInfo.email, 
      order.otp.code, 
      order.orderId
    );
    
    if (!emailSent) {
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to send OTP email' 
      });
    }
    
    res.json({ 
      success: true, 
      message: 'OTP resent to customer email',
      orderId: order.orderId,
      expiresAt: order.otp.expiresAt
    });
    
  } catch (error) {
    console.error('Error resending OTP:', error);
    res.status(500).json({ success: false, message: 'Failed to resend OTP' });
  }
});

// Mark delivery boy online
router.post('/online', verifyToken, requireDelivery, async (req, res) => {
  try {
    await DeliveryPerson.findByIdAndUpdate(req.user.id, { isOnline: true });
    res.json({ success: true, message: 'You are now online.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to go online.' });
  }
});
// Mark delivery boy offline
router.post('/offline', verifyToken, requireDelivery, async (req, res) => {
  try {
    await DeliveryPerson.findByIdAndUpdate(req.user.id, { isOnline: false });
    res.json({ success: true, message: 'You are now offline.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to go offline.' });
  }
});

module.exports = router; 