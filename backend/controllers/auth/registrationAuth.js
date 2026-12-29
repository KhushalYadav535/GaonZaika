const mongoose = require('mongoose');
const Customer = require('../../models/Customer');
const Vendor = require('../../models/Vendor');
const DeliveryPerson = require('../../models/DeliveryPerson');
const Restaurant = require('../../models/Restaurant');
const { sendVerificationOTP } = require('../../utils/emailService');
const { generateSecureOTP, generateToken, getModelByRole } = require('./shared');

// Shared in-memory registration session store (backed by global.registrationData for compatibility)
global.registrationData = global.registrationData || {};
const tempRegistrationData = global.registrationData;

// Cleanup expired registration data
const cleanupExpiredRegistrationData = () => {
  const now = new Date();
  Object.keys(tempRegistrationData).forEach((key) => {
    if (tempRegistrationData[key] && tempRegistrationData[key].expiresAt < now) {
      delete tempRegistrationData[key];
    }
  });
};

// Send Registration OTP
const sendRegistrationOTP = async (req, res) => {
  try {
    // Cleanup expired data first
    cleanupExpiredRegistrationData();

    const { name, phone, email, password, role, restaurantName, restaurantAddress, vehicleNumber } = req.body;

    if (!name || !phone || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'All required fields are missing.' });
    }

    if (role === 'admin') {
      return res.status(400).json({ success: false, message: 'Admin registration not allowed via this endpoint.' });
    }

    const Model = getModelByRole(role);
    if (!Model) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }

    // Check if user already exists
    const existingUser = await Model.findOne({
      $or: [{ email }, { phone }]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: `${role.charAt(0).toUpperCase() + role.slice(1)} with this email or phone already exists`
      });
    }

    // Generate OTP
    const otp = generateSecureOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min

    // Store in memory (in production, use Redis)
    tempRegistrationData[email] = {
      name,
      phone,
      email,
      password,
      role,
      restaurantName,
      restaurantAddress,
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

    return res.json({
      success: true,
      message: 'Registration OTP sent to your email. Please verify to complete registration.'
    });
  } catch (error) {
    console.error('Send registration OTP error:', error);
    res.status(500).json({ success: false, message: 'Failed to process request.' });
  }
};

// Verify Registration OTP and Create Account
const verifyRegistrationOTP = async (req, res) => {
  try {
    // Cleanup expired data first
    cleanupExpiredRegistrationData();

    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP are required.' });
    }

    // Get stored registration data
    if (!tempRegistrationData[email]) {
      return res.status(400).json({ success: false, message: 'Registration session expired. Please register again.' });
    }

    const registrationData = tempRegistrationData[email];

    // Check if OTP is expired
    if (new Date() > registrationData.expiresAt) {
      delete tempRegistrationData[email];
      return res.status(400).json({ success: false, message: 'OTP expired. Please register again.' });
    }

    // Verify OTP
    if (registrationData.otp !== otp) {
      return res.status(400).json({ success: false, message: 'Invalid OTP.' });
    }

    const Model = getModelByRole(registrationData.role);
    if (!Model) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }

    let user;

    // Create user based on role
    switch (registrationData.role) {
      case 'customer':
        user = new Customer({
          name: registrationData.name,
          phone: registrationData.phone,
          email: registrationData.email,
          password: registrationData.password,
          isEmailVerified: true // Mark as verified since OTP was verified
        });
        break;

      case 'vendor': {
        // Create vendor first with a dummy restaurantId
        const dummyRestaurantId = new mongoose.Types.ObjectId();
        user = new Vendor({
          name: registrationData.name,
          phone: registrationData.phone,
          email: registrationData.email,
          password: registrationData.password,
          restaurantId: dummyRestaurantId,
          pin: '1234',
          isEmailVerified: true,
          isActive: false,
          accountStatus: 'pending'
        });

        await user.save();

        // Create restaurant with vendor reference
        const restaurant = new Restaurant({
          name: registrationData.restaurantName,
          cuisine: 'Mixed',
          rating: 0,
          deliveryTime: {
            min: 30,
            max: 45
          },
          minOrder: 100,
          isOpen: true,
          isActive: false,
          vendorId: user._id,
          contact: {
            phone: registrationData.phone,
            email: registrationData.email
          },
          address: {
            fullAddress: registrationData.restaurantAddress || 'Address to be set',
            street: '',
            city: '',
            state: '',
            pincode: ''
          },
          location: {
            type: 'Point',
            coordinates: [0, 0]
          }
        });

        await restaurant.save();

        // Update vendor with the real restaurant reference
        user.restaurantId = restaurant._id;
        await user.save();
        break;
      }

      case 'delivery':
        user = new DeliveryPerson({
          name: registrationData.name,
          phone: registrationData.phone,
          email: registrationData.email,
          password: registrationData.password,
          vehicleDetails: {
            type: 'Bike',
            number: registrationData.vehicleNumber
          },
          isEmailVerified: true,
          isActive: false,
          accountStatus: 'pending'
        });
        break;

      default:
        return res.status(400).json({ success: false, message: 'Invalid role.' });
    }

    if (registrationData.role !== 'vendor') {
      await user.save();
    }

    // Generate token
    const token = generateToken(user._id, registrationData.role);

    // Clean up registration data
    delete tempRegistrationData[email];

    // Prepare response data based on role
    const responseData = {
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone
      }
    };

    if (registrationData.role === 'vendor') {
      responseData.user.restaurant = {
        id: user.restaurantId,
        name: registrationData.restaurantName
      };
    } else if (registrationData.role === 'delivery') {
      responseData.user.vehicleDetails = user.vehicleDetails;
    }

    res.status(201).json({
      success: true,
      message: `${registrationData.role.charAt(0).toUpperCase() + registrationData.role.slice(1)} registered successfully`,
      data: responseData
    });
  } catch (error) {
    console.error('Verify registration OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

module.exports = {
  tempRegistrationData,
  cleanupExpiredRegistrationData,
  sendRegistrationOTP,
  verifyRegistrationOTP
};
