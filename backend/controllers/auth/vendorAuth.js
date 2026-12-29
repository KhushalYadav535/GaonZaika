const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Vendor = require('../../models/Vendor');
const Restaurant = require('../../models/Restaurant');
const { sendVerificationOTP } = require('../../utils/emailService');
const { generateSecureOTP, generateToken } = require('./shared');
const { tempRegistrationData } = require('./registrationAuth');

// Vendor Authentication
exports.registerVendor = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { name, phone, email, password, restaurantName, restaurantAddress } = req.body;

    // Check if vendor already exists
    const existingVendor = await Vendor.findOne({
      $or: [{ email }, { phone }]
    });

    if (existingVendor) {
      return res.status(400).json({
        success: false,
        message: 'Vendor with this email or phone already exists'
      });
    }

    // Generate OTP for registration
    const otp = generateSecureOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min

    // Store registration data temporarily
    tempRegistrationData[email] = {
      name,
      phone,
      email,
      password,
      role: 'vendor',
      restaurantName,
      restaurantAddress,
      otp,
      expiresAt
    };

    // Send OTP via email
    try {
      await sendVerificationOTP(email, otp);
    } catch (e) {
      console.error('Error sending registration OTP email:', e);
      return res.status(500).json({ success: false, message: 'Failed to send OTP. Please try again.' });
    }

    res.json({
      success: true,
      message: 'Registration OTP sent to your email. Please verify to complete registration.'
    });
  } catch (error) {
    console.error('Vendor registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

exports.loginVendor = async (req, res) => {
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

    // ── Google Play Store Test Account Bypass ──
    const VENDOR_TEST_EMAIL = 'vendor@gaonzaika.com';
    const VENDOR_TEST_PASS = 'Vendor@123';
    if (email === VENDOR_TEST_EMAIL && password === VENDOR_TEST_PASS) {
      let vendor = await Vendor.findOne({ email: VENDOR_TEST_EMAIL }).populate('restaurantId');
      if (!vendor) {
        // Create a test restaurant first
        const testRestaurant = new Restaurant({
          name: 'Test Dhaba (Review)',
          cuisine: 'North Indian',
          rating: 4.5,
          deliveryTime: { min: 30, max: 45 },
          minOrder: 100,
          isOpen: true,
          isActive: true,
          contact: { phone: '+919999999999', email: VENDOR_TEST_EMAIL },
          address: {
            fullAddress: 'Test Address, Lucknow, UP',
            street: 'Test Street', city: 'Lucknow', state: 'UP', pincode: '226001'
          },
          location: { type: 'Point', coordinates: [80.9462, 26.8467] }
        });
        const dummyVendorId = new mongoose.Types.ObjectId();
        testRestaurant.vendorId = dummyVendorId;
        await testRestaurant.save();

        vendor = new Vendor({
          _id: dummyVendorId,
          name: 'Test Vendor',
          phone: '+919999999999',
          email: VENDOR_TEST_EMAIL,
          password: VENDOR_TEST_PASS,
          restaurantId: testRestaurant._id,
          pin: '1234',
          isEmailVerified: true,
          isActive: true
        });
        await vendor.save();
        // Update restaurant with real vendor id
        testRestaurant.vendorId = vendor._id;
        await testRestaurant.save();
        vendor = await Vendor.findOne({ email: VENDOR_TEST_EMAIL }).populate('restaurantId');
      }
      await vendor.updateLastLogin();
      const token = generateToken(vendor._id, 'vendor');
      return res.json({
        success: true,
        message: 'Login successful',
        data: {
          token,
          vendor: {
            id: vendor._id,
            name: vendor.name,
            email: vendor.email,
            phone: vendor.phone,
            restaurant: vendor.restaurantId
          }
        }
      });
    }
    // ── End Bypass ──

    // Find vendor by email
    const vendor = await Vendor.findOne({ email, isActive: true }).populate('restaurantId');

    if (!vendor) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await vendor.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Update last login
    await vendor.updateLastLogin();

    // Generate token
    const token = generateToken(vendor._id, 'vendor');

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        vendor: {
          id: vendor._id,
          name: vendor.name,
          email: vendor.email,
          phone: vendor.phone,
          restaurant: vendor.restaurantId
        }
      }
    });
  } catch (error) {
    console.error('Vendor login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};
