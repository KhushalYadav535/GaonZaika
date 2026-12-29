const { validationResult } = require('express-validator');
const Customer = require('../../models/Customer');
const Vendor = require('../../models/Vendor');
const DeliveryPerson = require('../../models/DeliveryPerson');
const Admin = require('../../models/Admin');
const { safeEqual, generateToken } = require('./shared');

// Admin Authentication
exports.registerAdmin = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { name, email, password } = req.body;

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ email });

    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: 'Admin with this email already exists'
      });
    }

    // Create admin
    const admin = new Admin({
      name,
      email,
      password,
      role: 'admin',
      permissions: ['read', 'write', 'delete', 'manage_users', 'manage_restaurants', 'manage_orders', 'view_analytics']
    });

    await admin.save();

    // Generate token
    const token = generateToken(admin._id, 'admin');

    res.status(201).json({
      success: true,
      message: 'Admin registered successfully',
      data: {
        token,
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role
        }
      }
    });
  } catch (error) {
    console.error('Admin registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

exports.loginAdmin = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, password } = req.body;

    // Find admin by email
    const admin = await Admin.findOne({ email, isActive: true });

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await admin.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Update last login
    await admin.updateLastLogin();

    // Generate token
    const token = generateToken(admin._id, 'admin');

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          permissions: admin.permissions
        }
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};

// PIN-based login (for demo purposes)
exports.loginWithPIN = async (req, res) => {
  try {
    const { pin, role } = req.body;

    let user;
    let userRole;

    switch (role) {
      case 'vendor':
        user = await Vendor.findOne({ isActive: true }).populate('restaurantId');
        if (user && await user.comparePin(pin)) {
          userRole = 'vendor';
        } else {
          user = null;
        }
        break;
      case 'delivery':
        // PIN login removed for delivery - use email/password login instead
        user = null;
        break;
      case 'admin':
        // Require env-configured ADMIN_PIN (no hardcoded fallback)
        if (process.env.ADMIN_PIN && safeEqual(String(pin), process.env.ADMIN_PIN)) {
          const adminDoc = await Admin.findOne({ role: 'super_admin', isActive: true })
            || await Admin.findOne({ isActive: true });
          if (adminDoc) {
            user = adminDoc;
            userRole = adminDoc.role;
          }
        }
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid role'
        });
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid PIN'
      });
    }

    // Generate token
    const token = generateToken(user._id, userRole);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user._id,
          role: userRole,
          ...(user.name && { name: user.name }),
          ...(user.email && { email: user.email }),
          ...(user.phone && { phone: user.phone }),
          ...(user.restaurantId && { restaurant: user.restaurantId })
        }
      }
    });
  } catch (error) {
    console.error('PIN login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};

exports.validateToken = async (req, res) => {
  try {
    // The auth middleware already verified the token
    // We just need to return the user info
    const { id, role } = req.user;

    let userData;

    switch (role) {
      case 'customer': {
        const customer = await Customer.findById(id).select('-password');
        if (!customer || !customer.isActive) {
          return res.status(401).json({
            success: false,
            message: 'Invalid or inactive account'
          });
        }
        userData = {
          id: customer._id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          addresses: customer.addresses
        };
        break;
      }

      case 'vendor': {
        const vendor = await Vendor.findById(id).populate('restaurant').select('-password');
        if (!vendor || !vendor.isActive) {
          return res.status(401).json({
            success: false,
            message: 'Invalid or inactive account'
          });
        }
        userData = {
          id: vendor._id,
          name: vendor.name,
          email: vendor.email,
          phone: vendor.phone,
          restaurant: vendor.restaurant
        };
        break;
      }

      case 'delivery': {
        const deliveryPerson = await DeliveryPerson.findById(id).select('-password');
        if (!deliveryPerson || !deliveryPerson.isActive) {
          return res.status(401).json({
            success: false,
            message: 'Invalid or inactive account'
          });
        }
        userData = {
          id: deliveryPerson._id,
          name: deliveryPerson.name,
          email: deliveryPerson.email,
          phone: deliveryPerson.phone,
          vehicleNumber: deliveryPerson.vehicleNumber
        };
        break;
      }

      case 'admin': {
        const admin = await Admin.findById(id).select('-password');
        if (!admin || !admin.isActive) {
          return res.status(401).json({
            success: false,
            message: 'Invalid or inactive account'
          });
        }
        userData = {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          permissions: admin.permissions
        };
        break;
      }

      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid user role'
        });
    }

    res.json({
      success: true,
      message: 'Token is valid',
      data: {
        user: userData,
        role: role
      }
    });
  } catch (error) {
    console.error('Token validation error:', error);
    res.status(500).json({
      success: false,
      message: 'Token validation failed',
      error: error.message
    });
  }
};
