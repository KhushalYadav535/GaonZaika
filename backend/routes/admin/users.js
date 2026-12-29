const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');
const Vendor = require('../../models/Vendor');
const DeliveryPerson = require('../../models/DeliveryPerson');
const Customer = require('../../models/Customer');
const Order = require('../../models/Order');
const Restaurant = require('../../models/Restaurant');
const { requireSuperAdmin } = require('../../middleware/auth');

// Get all users (admin view)
router.get('/users', async (req, res) => {
  try {
    const { role, limit = 20, page = 1 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = { isActive: true };
    let model;

    if (role === 'vendor') {
      model = Vendor;
      // Only populate restaurantId for Vendor
      const users = await model.find(query)
        .select('-pin')
        .populate('restaurantId', 'name')
        .sort({ createdAt: -1 })
        .limit(parseInt(limit))
        .skip(skip);
      const total = await model.countDocuments(query);
      return res.json({
        success: true,
        data: users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } else if (role === 'delivery') {
      model = DeliveryPerson;
      // Populate zoneId so Admin can manage zone-wise rider assignment
      const users = await model.find(query)
        .select('-pin -password')
        .populate('zoneId', 'name code status color')
        .sort({ createdAt: -1 })
        .limit(parseInt(limit))
        .skip(skip);
      const total = await model.countDocuments(query);
      return res.json({
        success: true,
        data: users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } else {
      // Return vendors, delivery persons, and customers
      const vendors = await Vendor.find({ isActive: true })
        .select('-pin')
        .populate('restaurantId', 'name')
        .limit(parseInt(limit))
        .skip(skip);

      const deliveryPersons = await DeliveryPerson.find({ isActive: true })
        .select('-pin -password')
        .populate('zoneId', 'name code status color')
        .limit(parseInt(limit))
        .skip(skip);

      const customers = await Customer.find({ isActive: true })
        .select('-password')
        .limit(parseInt(limit))
        .skip(skip);

      const totalVendors = await Vendor.countDocuments({ isActive: true });
      const totalDeliveryPersons = await DeliveryPerson.countDocuments({ isActive: true });
      const totalCustomers = await Customer.countDocuments({ isActive: true });

      return res.json({
        success: true,
        data: {
          vendors,
          deliveryPersons,
          customers
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: totalVendors + totalDeliveryPersons + totalCustomers,
          pages: Math.ceil((totalVendors + totalDeliveryPersons + totalCustomers) / parseInt(limit))
        }
      });
    }
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users'
    });
  }
});

// Get user stats (admin view)
router.get('/users/:id/stats', async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.query; // vendor, delivery, customer

    let stats = { totalOrders: 0, deliveredOrders: 0, cancelledOrders: 0, revenue: 0 };

    if (role === 'vendor') {
      const vendor = await Vendor.findById(id);
      if (!vendor || !vendor.restaurantId) {
        return res.json({ success: true, data: stats });
      }
      const orders = await Order.find({ restaurantId: vendor.restaurantId });
      stats.totalOrders = orders.length;
      stats.deliveredOrders = orders.filter(o => o.status === 'Delivered').length;
      stats.cancelledOrders = orders.filter(o => o.status === 'Cancelled').length;
      stats.revenue = orders.filter(o => o.status === 'Delivered').reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    } else if (role === 'delivery') {
      const orders = await Order.find({ deliveryPersonId: id });
      stats.totalOrders = orders.length;
      stats.deliveredOrders = orders.filter(o => o.status === 'Delivered').length;
      stats.cancelledOrders = orders.filter(o => o.status === 'Cancelled').length;
    } else if (role === 'customer') {
      const customer = await Customer.findById(id);
      if (!customer) return res.json({ success: true, data: stats });
      const orders = await Order.find({ 'customerInfo.phone': customer.phone });
      stats.totalOrders = orders.length;
      stats.deliveredOrders = orders.filter(o => o.status === 'Delivered').length;
      stats.cancelledOrders = orders.filter(o => o.status === 'Cancelled').length;
      stats.revenue = orders.filter(o => o.status !== 'Cancelled').reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    } else {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    res.json({ success: true, data: stats });
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch stats' });
  }
});

// Update user (admin view)
router.put('/users/:id', async (req, res) => {
  try {
    console.log('PUT /users/:id called');
    console.log('Request params:', req.params);
    console.log('Request body:', req.body);

    const { id } = req.params;
    const { name, email, phone, role } = req.body;

    console.log('Extracted data:', { id, name, email, phone, role });

    let model;
    if (role === 'vendor') {
      model = Vendor;
      console.log('Using Vendor model');
    } else if (role === 'delivery') {
      model = DeliveryPerson;
      console.log('Using DeliveryPerson model');
    } else {
      console.log('Invalid role specified:', role);
      return res.status(400).json({
        success: false,
        message: 'Invalid role specified'
      });
    }

    console.log('Attempting to update user with ID:', id);
    const updatedUser = await model.findByIdAndUpdate(
      id,
      { name, email, phone },
      { new: true, runValidators: true }
    ).select('-pin');

    console.log('Update result:', updatedUser);

    if (!updatedUser) {
      console.log('User not found with ID:', id);
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    console.log('User updated successfully');
    res.json({
      success: true,
      message: 'User updated successfully',
      data: updatedUser
    });
  } catch (error) {
    console.error('Error updating user:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Failed to update user',
      error: error.message
    });
  }
});

// Delete user (admin view)
router.delete('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    let model;
    if (role === 'vendor') {
      model = Vendor;
    } else if (role === 'delivery') {
      model = DeliveryPerson;
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid role specified'
      });
    }

    const deletedUser = await model.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    );

    if (!deletedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user'
    });
  }
});

// ─── VENDOR LIVE TOGGLE (Admin Control) ────────────────────────────
// POST /admin/vendors/:id/toggle-live
router.post('/vendors/:id/toggle-live', async (req, res) => {
  try {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    // Use existing model method that also updates restaurant's isOpen
    await vendor.toggleLiveStatus();

    res.json({
      success: true,
      message: `Vendor "${vendor.name}" is now ${vendor.isLive ? '🟢 LIVE' : '🔴 OFFLINE'}`,
      data: {
        vendorId: vendor._id,
        name: vendor.name,
        isLive: vendor.isLive,
        restaurantId: vendor.restaurantId
      }
    });
  } catch (error) {
    console.error('Error toggling vendor live status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle vendor status' });
  }
});

// ─── CUSTOMER MANAGEMENT ─────────────────────────────────────────

// GET /admin/customers
// Fetch all customers with their total orders and total amount spent
router.get('/customers', async (req, res) => {
  try {
    // Get all customers (excluding passwords)
    const customers = await Customer.find().select('-password').sort({ createdAt: -1 }).lean();

    // Build phone variations to catch all formats (+91, 91, or 10-digit)
    const allPhoneVariations = [];
    const customerPhoneMap = {}; // Maps variations back to the exact customer phone

    customers.forEach(c => {
      let p = c.phone.trim();
      let variations = [p];

      if (p.startsWith('+91')) {
        variations.push(p.substring(3)); // 10 digit
        variations.push(p.substring(1)); // 91...
      } else if (p.startsWith('91') && p.length === 12) {
        variations.push(p.substring(2)); // 10 digit
        variations.push('+' + p);        // +91...
      } else if (p.length === 10) {
        variations.push('+91' + p);
        variations.push('91' + p);
      }

      variations.forEach(v => {
        allPhoneVariations.push(v);
        customerPhoneMap[v] = c.phone;
      });
    });

    const orderStats = await Order.aggregate([
      { $match: { 'customerInfo.phone': { $in: allPhoneVariations } } },
      {
        $group: {
          _id: '$customerInfo.phone',
          totalOrders: { $sum: 1 },
          totalSpent: { $sum: '$totalAmount' }
        }
      }
    ]);

    // Create a map for quick lookup using the original customer phone format
    const statsMap = {};
    orderStats.forEach(stat => {
      const originalPhone = customerPhoneMap[stat._id];
      if (originalPhone) {
        if (!statsMap[originalPhone]) {
          statsMap[originalPhone] = { totalOrders: 0, totalSpent: 0 };
        }
        statsMap[originalPhone].totalOrders += stat.totalOrders;
        statsMap[originalPhone].totalSpent += stat.totalSpent;
      }
    });

    // Merge stats with customers
    const customersWithStats = customers.map(customer => {
      const stats = statsMap[customer.phone] || { totalOrders: 0, totalSpent: 0 };
      return {
        ...customer,
        totalOrders: stats.totalOrders,
        totalSpent: stats.totalSpent
      };
    });

    res.json({ success: true, data: customersWithStats });
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch customers' });
  }
});

// PUT /admin/customers/:id/toggle-status
// Block or unblock a customer
router.put('/customers/:id/toggle-status', async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    customer.isActive = !customer.isActive;
    await customer.save();

    res.json({ success: true, data: customer, message: `Customer ${customer.isActive ? 'unblocked' : 'blocked'} successfully` });
  } catch (error) {
    console.error('Error toggling customer status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle status' });
  }
});

// ─── CUSTOMER OTP VIEWER (Admin Support Tool) ──────────────────────
// GET /admin/customers/otp?phone=9876543210
// Used when customer says "OTP nahi aaya" — admin manually share kare
router.get('/customers/otp', requireSuperAdmin, async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number required' });
    }

    const customer = await Customer.findOne({ phone: phone.trim() });
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: `Is phone number se koi customer registered nahi hai: ${phone}`
      });
    }

    // Check if OTP exists and is still valid
    if (!customer.phoneOTP || !customer.phoneOTP.code) {
      return res.status(404).json({
        success: false,
        message: `${customer.name} ke liye koi active OTP nahi hai. Customer ko app se dobara OTP bhejne ko kahein.`
      });
    }

    const isExpired = customer.phoneOTP.expiresAt && new Date() > new Date(customer.phoneOTP.expiresAt);

    res.json({
      success: true,
      data: {
        customerName: customer.name,
        phone: customer.phone,
        email: customer.email,
        otp: customer.phoneOTP.code,
        expiresAt: customer.phoneOTP.expiresAt,
        isExpired,
        timeRemaining: isExpired ? 'Expired' : `${Math.max(0, Math.round((new Date(customer.phoneOTP.expiresAt) - new Date()) / 60000))} minutes remaining`
      }
    });
  } catch (error) {
    console.error('Error fetching customer OTP:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch OTP' });
  }
});

// ─── GENERATE OTP FOR CUSTOMER (Admin Support Tool) ────────────────
// POST /admin/customers/generate-otp
// Admin manually banata hai naya OTP jab customer ka SMS nahi aata
// Ye OTP wahi field me save hota hai jo app login verify karta hai
router.post('/customers/generate-otp', async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number required' });
    }

    const customer = await Customer.findOne({ phone: phone.trim() });
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: `Is phone number se koi customer registered nahi hai: ${phone}. Pehle customer ko app pe register karwao.`
      });
    }

    // Generate fresh 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();

    // Valid for 10 minutes (same as normal OTP flow)
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Save to customer's phoneOTP field — app verify karta hai isi field ko
    customer.phoneOTP = { code: otp, expiresAt };
    await customer.save();

    res.json({
      success: true,
      message: `✅ ${customer.name} ke liye naya OTP generate ho gaya!`,
      data: {
        customerName: customer.name,
        phone: customer.phone,
        otp,
        expiresAt,
        validFor: '10 minutes',
        instruction: `Customer ko ye OTP batao: ${otp} — App me "Enter OTP" screen pe type kare`
      }
    });
  } catch (error) {
    console.error('Error generating OTP:', error);
    res.status(500).json({ success: false, message: 'OTP generate karne mein error' });
  }
});

// ─── CREATE VENDOR (Admin) ────────────────────────────────────────────────────
// Admin creates a vendor + restaurant in one step
router.post('/create-vendor', [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('phone').notEmpty().withMessage('Phone is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('restaurantName').notEmpty().withMessage('Restaurant name is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg });
    }

    const { name, email, phone, password, restaurantName, restaurantAddress, cuisine, lat, lng } = req.body;

    // Check duplicates
    const existingVendor = await Vendor.findOne({ $or: [{ email: email.toLowerCase() }, { phone }] });
    if (existingVendor) {
      return res.status(400).json({ success: false, message: 'Vendor with this email or phone already exists' });
    }

    // Create restaurant first with a placeholder vendorId
    const placeholderId = new mongoose.Types.ObjectId();
    const restaurant = new Restaurant({
      name: restaurantName,
      cuisine: cuisine || 'Mixed',
      contact: { phone, email: email.toLowerCase() },
      address: { fullAddress: restaurantAddress || 'Address to be updated' },
      location: { type: 'Point', coordinates: [Number(lng) || 0, Number(lat) || 0] },
      vendorId: placeholderId,
      isActive: true,
      isOpen: true
    });
    await restaurant.save();

    // Create vendor with real restaurant ID
    const vendor = new Vendor({
      _id: placeholderId,
      name,
      email: email.toLowerCase(),
      phone,
      password,   // pre-save hook will hash
      pin: '1234',
      restaurantId: restaurant._id,
      isEmailVerified: true,
      isActive: true,
      accountStatus: 'approved'
    });
    await vendor.save();

    // Update restaurant vendorId to real vendor ID
    restaurant.vendorId = vendor._id;
    await restaurant.save();

    return res.status(201).json({
      success: true,
      message: 'Vendor created successfully',
      data: {
        vendor: { id: vendor._id, name: vendor.name, email: vendor.email, phone: vendor.phone },
        restaurant: { id: restaurant._id, name: restaurant.name }
      }
    });
  } catch (error) {
    console.error('Create vendor error:', error);
    res.status(500).json({ success: false, message: 'Failed to create vendor', error: error.message });
  }
});

// ─── CREATE DELIVERY BOY (Admin) ─────────────────────────────────────────────
router.post('/create-delivery', [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('phone').notEmpty().withMessage('Phone is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('vehicleNumber').notEmpty().withMessage('Vehicle number is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg });
    }

    const { name, email, phone, password, vehicleNumber } = req.body;

    const existing = await DeliveryPerson.findOne({ $or: [{ email: email.toLowerCase() }, { phone }] });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Delivery person with this email or phone already exists' });
    }

    const delivery = new DeliveryPerson({
      name,
      email: email.toLowerCase(),
      phone,
      password,   // pre-save hook will hash
      pin: '5678',
      vehicleDetails: { type: 'Bike', number: vehicleNumber },
      isEmailVerified: true,
      isActive: true,
      accountStatus: 'approved'
    });
    await delivery.save();

    return res.status(201).json({
      success: true,
      message: 'Delivery person created successfully',
      data: { id: delivery._id, name: delivery.name, email: delivery.email, phone: delivery.phone, vehicleNumber }
    });
  } catch (error) {
    console.error('Create delivery error:', error);
    res.status(500).json({ success: false, message: 'Failed to create delivery person', error: error.message });
  }
});

// ─── ONBOARDING ROUTES ──────────────────────────────────────────────────────────
router.get('/onboarding/pending', async (req, res) => {
  try {
    // Fetch pending vendors
    const pendingVendors = await Vendor.find({ accountStatus: 'pending' })
      .select('name email phone createdAt')
      .lean();

    // Fetch pending delivery persons
    const pendingDelivery = await DeliveryPerson.find({ accountStatus: 'pending' })
      .select('name email phone vehicleDetails createdAt')
      .lean();

    // Map to a common format
    const applications = [
      ...pendingVendors.map(v => ({
        id: v._id,
        name: v.name,
        email: v.email,
        phone: v.phone,
        role: 'vendor',
        createdAt: v.createdAt,
        status: 'pending'
      })),
      ...pendingDelivery.map(d => ({
        id: d._id,
        name: d.name,
        email: d.email,
        phone: d.phone,
        role: 'delivery',
        vehicleDetails: d.vehicleDetails,
        createdAt: d.createdAt,
        status: 'pending'
      }))
    ];

    // Sort by newest first
    applications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ success: true, data: applications });
  } catch (error) {
    console.error('Fetch pending onboarding error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending applications' });
  }
});

router.put('/onboarding/:id/:role/:action', async (req, res) => {
  try {
    const { id, role, action } = req.params;

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid action' });
    }

    const Model = role === 'vendor' ? Vendor : DeliveryPerson;

    const user = await Model.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (action === 'approve') {
      user.accountStatus = 'approved';
      user.isActive = true;
    } else {
      user.accountStatus = 'rejected';
      user.isActive = false;
    }

    await user.save();

    // If it's a vendor, we should also activate their restaurant
    if (role === 'vendor' && user.restaurantId) {
      const restaurant = await Restaurant.findById(user.restaurantId);
      if (restaurant) {
        restaurant.isActive = action === 'approve';
        await restaurant.save();
      }
    }

    res.json({ success: true, message: `Application ${action}d successfully`, data: { id, role, accountStatus: user.accountStatus } });
  } catch (error) {
    console.error('Update onboarding status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update application status' });
  }
});

// ─── RESET PASSWORD (Admin) ───────────────────────────────────────────────────
router.post('/reset-password', [
  body('id').notEmpty().withMessage('User ID is required'),
  body('role').isIn(['vendor', 'delivery']).withMessage('Role must be vendor or delivery'),
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg });
    }

    const { id, role, newPassword } = req.body;
    const Model = role === 'vendor' ? Vendor : DeliveryPerson;

    const user = await Model.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.password = newPassword;  // pre-save hook hashes
    await user.save();

    return res.json({ success: true, message: `Password reset successfully for ${user.name}` });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password', error: error.message });
  }
});

// ─── LIVE DELIVERY TRACKING ──────────────────────────────────────────
router.get('/delivery-locations', async (req, res) => {
  try {
    // Fetch only active, approved, and online delivery persons
    const onlineStaff = await DeliveryPerson.find({
      isActive: true,
      accountStatus: 'approved',
      isOnline: true
    }).select('name phone currentLocation isAvailable');

    res.json({ success: true, data: onlineStaff });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch delivery locations' });
  }
});

module.exports = router;
