const crypto = require('crypto');
const { validationResult } = require('express-validator');
const Customer = require('../../models/Customer');
const { sendVerificationOTP } = require('../../utils/emailService');
const { sendLoginOTP, sendRegistrationOTP } = require('../../utils/smsService');
const { formatIndianPhone, buildPhoneQuery } = require('../../utils/phoneUtils');
const {
  PLAY_STORE_REVIEWER_PHONE,
  generateSecureOTP,
  generateSecurePassword,
  safeEqual,
  generateToken
} = require('./shared');
const { tempRegistrationData } = require('./registrationAuth');

// Customer Authentication
exports.registerCustomer = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { name, phone, email, password } = req.body;

    // Check if customer already exists
    const existingCustomer = await Customer.findOne({
      $or: [{ email }, { phone }]
    });

    if (existingCustomer) {
      return res.status(400).json({
        success: false,
        message: 'Customer with this email or phone already exists'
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
      role: 'customer',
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
    console.error('Customer registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

exports.loginCustomer = async (req, res) => {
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

    // Find customer by email
    const customer = await Customer.findOne({ email, isActive: true });

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await customer.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Update last login
    await customer.updateLastLogin();

    // Generate token
    const token = generateToken(customer._id, 'customer');

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        customer: {
          id: customer._id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          addresses: customer.addresses
        }
      }
    });
  } catch (error) {
    console.error('Customer login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};

// Customer Phone-based OTP Authentication
// Send OTP for login
exports.sendCustomerLoginOTP = async (req, res) => {
  try {
    const { phone, channel } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    const formattedPhone = formatIndianPhone(phone);
    if (!formattedPhone) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit Indian mobile number enter karein.'
      });
    }

    // Google Play Store Bypass
    if (formattedPhone === PLAY_STORE_REVIEWER_PHONE) {
      return res.json({
        success: true,
        message: 'OTP sent to your phone number'
      });
    }

    // Find customer (supports +91 / 91 / 10-digit stored formats)
    const phoneQuery = buildPhoneQuery(formattedPhone);
    const customer = await Customer.findOne({ ...phoneQuery });

    if (!customer) {
      // For security, don't reveal if phone exists
      return res.json({
        success: true,
        message: 'Agar yeh number registered hai to OTP bhej diya gaya hai. Naye user Register tab use karein.'
      });
    }

    if (customer.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated by the admin. Please contact support.'
      });
    }

    // Keep phone format consistent in DB
    if (customer.phone !== formattedPhone) {
      customer.phone = formattedPhone;
    }

    // Generate OTP
    const otp = generateSecureOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP in customer record
    customer.phoneOTP = { code: otp, expiresAt };
    await customer.save();

    // Send OTP via requested channel (SMS or WhatsApp)
    const smsResult = await sendLoginOTP(formattedPhone, otp, channel);

    if (!smsResult.success) {
      // SMS fail hone par bhi OTP DB mein saved hai, soft-fail karein
      console.warn('[SMS_WARN] Login OTP SMS delivery failed for', formattedPhone, '| Error:', smsResult.errorCode, smsResult.userMessage);
      return res.json({
        success: true,
        smsFailed: true,
        message: 'OTP bhejne mein dikkat aayi. Agar SMS na aaye to app support se contact karein ya dusra number try karein.',
        hint: process.env.NODE_ENV !== 'production' ? `[DEV] OTP: ${otp}` : undefined
      });
    }

    res.json({
      success: true,
      message: 'OTP sent to your phone number'
    });
  } catch (error) {
    console.error('Send customer login OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send OTP',
      error: error.message
    });
  }
};

// Verify OTP and login
exports.verifyCustomerLoginOTP = async (req, res) => {
  try {
    const { phone, otp } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and OTP are required'
      });
    }

    const formattedPhone = formatIndianPhone(phone);
    if (!formattedPhone) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit Indian mobile number enter karein.'
      });
    }

    // Play Store reviewer OTP bypass (ONLY for reviewer phone + env-configured MASTER_OTP)
    const masterOtp = process.env.MASTER_OTP;
    if (
      formattedPhone === PLAY_STORE_REVIEWER_PHONE &&
      Boolean(masterOtp) &&
      safeEqual(String(otp), masterOtp)
    ) {
      let customer = await Customer.findOne({ ...buildPhoneQuery(formattedPhone), isActive: true });
      if (!customer) {
        customer = new Customer({
          name: 'PlayStore Reviewer',
          phone: formattedPhone,
          email: 'reviewer@gaonzaika.com',
          password: generateSecurePassword(),
          isPhoneVerified: true,
          isActive: true
        });
        await customer.save();
      }

      console.warn('[REVIEWER_OTP] Used for Play Store reviewer login:', formattedPhone);
      await customer.updateLastLogin();

      const token = generateToken(customer._id, 'customer');

      return res.json({
        success: true,
        message: 'Login successful',
        data: {
          token,
          customer: {
            id: customer._id,
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            addresses: customer.addresses
          }
        }
      });
    }

    // Find customer
    const customer = await Customer.findOne({ ...buildPhoneQuery(formattedPhone), isActive: true });

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: 'Invalid phone number'
      });
    }

    // Check if OTP exists and is valid
    if (!customer.phoneOTP || !customer.phoneOTP.code) {
      return res.status(400).json({
        success: false,
        message: 'OTP not found. Please request a new OTP.'
      });
    }

    // Check if OTP is expired
    if (new Date() > customer.phoneOTP.expiresAt) {
      customer.phoneOTP = undefined;
      await customer.save();
      return res.status(400).json({
        success: false,
        message: 'OTP expired. Please request a new OTP.'
      });
    }

    // Verify OTP
    if (customer.phoneOTP.code !== otp) {
      return res.status(401).json({
        success: false,
        message: 'Invalid OTP'
      });
    }

    // Clear OTP
    customer.phoneOTP = undefined;
    customer.isPhoneVerified = true;
    await customer.updateLastLogin();
    await customer.save();

    // Generate token
    const token = generateToken(customer._id, 'customer');

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        customer: {
          id: customer._id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          addresses: customer.addresses
        }
      }
    });
  } catch (error) {
    console.error('Verify customer login OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};

// Send OTP for registration
exports.sendCustomerRegistrationOTP = async (req, res) => {
  try {
    const { name, phone, referralCode, channel } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Name and phone number are required'
      });
    }

    const formattedPhone = formatIndianPhone(phone);
    if (!formattedPhone) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit Indian mobile number enter karein.'
      });
    }

    // Google Play Store Bypass
    if (formattedPhone === PLAY_STORE_REVIEWER_PHONE) {
      return res.json({
        success: true,
        message: 'OTP sent to your phone number'
      });
    }

    // Check if customer already exists
    const existingCustomer = await Customer.findOne(buildPhoneQuery(formattedPhone));

    if (existingCustomer) {
      return res.status(400).json({
        success: false,
        message: 'Customer with this phone number already exists'
      });
    }

    // Generate OTP
    const otp = generateSecureOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store registration data temporarily
    tempRegistrationData[formattedPhone] = {
      name,
      phone: formattedPhone,
      role: 'customer',
      otp,
      expiresAt,
      referralCode: referralCode ? referralCode.toUpperCase().trim() : null
    };

    // Send OTP via requested channel
    const smsResult = await sendRegistrationOTP(formattedPhone, otp, channel);

    if (!smsResult.success) {
      // SMS fail hone par bhi OTP memory mein saved hai, soft-fail karein
      console.warn('[SMS_WARN] Registration OTP SMS delivery failed for', formattedPhone, '| Error:', smsResult.errorCode, smsResult.userMessage);
      return res.json({
        success: true,
        smsFailed: true,
        message: 'OTP bhejne mein dikkat aayi. Agar SMS na aaye to app support se contact karein ya dusra number try karein.',
        hint: process.env.NODE_ENV !== 'production' ? `[DEV] OTP: ${otp}` : undefined
      });
    }

    res.json({
      success: true,
      message: 'OTP sent to your phone number'
    });
  } catch (error) {
    console.error('Send customer registration OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send OTP',
      error: error.message
    });
  }
};

// Verify OTP and register
exports.verifyCustomerRegistrationOTP = async (req, res) => {
  try {
    const { phone, otp } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and OTP are required'
      });
    }

    const formattedPhone = formatIndianPhone(phone);
    if (!formattedPhone) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit Indian mobile number enter karein.'
      });
    }

    // Play Store reviewer OTP bypass (ONLY for reviewer phone + env-configured MASTER_OTP)
    const masterOtp = process.env.MASTER_OTP;
    if (
      formattedPhone === PLAY_STORE_REVIEWER_PHONE &&
      Boolean(masterOtp) &&
      safeEqual(String(otp), masterOtp)
    ) {
      let customer = await Customer.findOne(buildPhoneQuery(formattedPhone));
      if (!customer) {
        const regData = tempRegistrationData[formattedPhone];
        const regName = regData ? regData.name : 'PlayStore Reviewer';
        const prefix = regName.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, '') || 'USR';
        const randomStr = crypto.randomBytes(2).toString('hex').toUpperCase();

        customer = new Customer({
          name: regName,
          phone: formattedPhone,
          email: 'reviewer@gaonzaika.com',
          password: generateSecurePassword(),
          isPhoneVerified: true,
          isActive: true,
          referralCode: `${prefix}-${randomStr}`
        });
        await customer.save();
      }

      if (tempRegistrationData[formattedPhone]) {
        delete tempRegistrationData[formattedPhone];
      }

      console.warn('[REVIEWER_OTP] Used for Play Store reviewer registration:', formattedPhone);
      const token = generateToken(customer._id, 'customer');

      return res.status(201).json({
        success: true,
        message: 'Customer registered successfully',
        data: {
          token,
          customer: {
            id: customer._id,
            name: customer.name,
            email: customer.email,
            phone: customer.phone
          }
        }
      });
    }

    // Get stored registration data
    if (!tempRegistrationData[formattedPhone]) {
      return res.status(400).json({
        success: false,
        message: 'Registration session expired. Please register again.'
      });
    }

    const registrationData = tempRegistrationData[formattedPhone];

    // Check if OTP is expired
    if (new Date() > registrationData.expiresAt) {
      delete tempRegistrationData[formattedPhone];
      return res.status(400).json({
        success: false,
        message: 'OTP expired. Please register again.'
      });
    }

    // Verify OTP
    if (registrationData.otp !== otp) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP'
      });
    }

    // Check if customer already exists (double check)
    const existingCustomer = await Customer.findOne(buildPhoneQuery(formattedPhone));
    if (existingCustomer) {
      delete tempRegistrationData[formattedPhone];
      return res.status(400).json({
        success: false,
        message: 'Customer with this phone number already exists'
      });
    }

    // Generate a unique referral code for the new customer
    const prefix = registrationData.name ? registrationData.name.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, '') : 'GZ';
    const randomStr = crypto.randomBytes(2).toString('hex').toUpperCase();
    const newReferralCode = `${prefix}-${randomStr}`;

    // Create customer
    const customer = new Customer({
      name: registrationData.name,
      phone: formattedPhone,
      email: `${formattedPhone.replace(/\+/g, '')}@gaonzaika.com`,
      password: generateSecurePassword(),
      isPhoneVerified: true,
      isEmailVerified: false,
      referralCode: newReferralCode
    });

    // Process referral if provided
    if (registrationData.referralCode) {
      const referringCustomer = await Customer.findOne({ referralCode: registrationData.referralCode });
      if (referringCustomer) {
        customer.referredBy = referringCustomer._id;
        customer.zaikaCoins = 5; // Reward new user with 5 coins

        // Reward referrer with 5 coins
        referringCustomer.zaikaCoins = (referringCustomer.zaikaCoins || 0) + 5;
        await referringCustomer.save();
      }
    }

    await customer.save();

    // Generate token
    const token = generateToken(customer._id, 'customer');

    // Clean up registration data
    delete tempRegistrationData[formattedPhone];

    res.status(201).json({
      success: true,
      message: 'Customer registered successfully',
      data: {
        token,
        customer: {
          id: customer._id,
          name: customer.name,
          phone: customer.phone,
          email: customer.email
        }
      }
    });
  } catch (error) {
    console.error('Verify customer registration OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};
