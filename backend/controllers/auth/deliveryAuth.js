const { validationResult } = require('express-validator');
const DeliveryPerson = require('../../models/DeliveryPerson');
const { sendVerificationOTP } = require('../../utils/emailService');
const { generateSecureOTP, generateToken } = require('./shared');
const { tempRegistrationData } = require('./registrationAuth');

// Delivery Person Authentication
exports.registerDelivery = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { name, phone, email, password, vehicleNumber } = req.body;

    // Check if delivery person already exists
    const existingDelivery = await DeliveryPerson.findOne({
      $or: [{ email }, { phone }]
    });

    if (existingDelivery) {
      return res.status(400).json({
        success: false,
        message: 'Delivery person with this email or phone already exists'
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
      role: 'delivery',
      vehicleNumber,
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
    console.error('Delivery registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

exports.loginDelivery = async (req, res) => {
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
    const DELIVERY_TEST_EMAIL = 'khushalyadav53@gmail.com';
    const DELIVERY_TEST_PASS = 'Khus12';
    if (email === DELIVERY_TEST_EMAIL && password === DELIVERY_TEST_PASS) {
      let deliveryPerson = await DeliveryPerson.findOne({ email: DELIVERY_TEST_EMAIL });
      if (!deliveryPerson) {
        deliveryPerson = new DeliveryPerson({
          name: 'Khushal Yadav',
          phone: '+919876543210',
          email: DELIVERY_TEST_EMAIL,
          password: DELIVERY_TEST_PASS,
          vehicleDetails: { type: 'Bike', number: 'UP32AB1234' },
          isEmailVerified: true,
          isActive: true
        });
        await deliveryPerson.save();
      }
      deliveryPerson.isOnline = false;
      await deliveryPerson.updateLastLogin();
      const token = generateToken(deliveryPerson._id, 'delivery');
      return res.json({
        success: true,
        message: 'Login successful',
        data: {
          token,
          deliveryPerson: {
            id: deliveryPerson._id,
            name: deliveryPerson.name,
            email: deliveryPerson.email,
            phone: deliveryPerson.phone,
            vehicleDetails: deliveryPerson.vehicleDetails
          }
        }
      });
    }
    // ── End Bypass ──

    // Find delivery person by email
    const deliveryPerson = await DeliveryPerson.findOne({ email, isActive: true });

    if (!deliveryPerson) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await deliveryPerson.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Update last login and reset online status
    deliveryPerson.isOnline = false;
    await deliveryPerson.updateLastLogin();

    // Generate token
    const token = generateToken(deliveryPerson._id, 'delivery');

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        deliveryPerson: {
          id: deliveryPerson._id,
          name: deliveryPerson.name,
          email: deliveryPerson.email,
          phone: deliveryPerson.phone,
          vehicleDetails: deliveryPerson.vehicleDetails
        }
      }
    });
  } catch (error) {
    console.error('Delivery login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};
