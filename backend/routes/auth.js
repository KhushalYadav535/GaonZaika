const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const authController = require('../controllers/authController');
const { verifyToken, getUser, requireSuperAdmin } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

// Strict rate limiter for OTP endpoints (Per IP)
const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour window
  max: 3, // start blocking after 3 requests
  message: {
    success: false,
    message: 'Too many OTP requests from this IP, please try again after an hour'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Brute-force limiter for OTP / PIN verification endpoints (Per IP)
const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 15, // max 15 verification attempts per 15 min per IP
  message: {
    success: false,
    message: 'Too many verification attempts. Please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// GLOBAL rate limiter to prevent SMS Bombing (Rotating IPs)
const globalOtpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes window
  max: 10, // Max 10 OTP requests from ALL users combined per 10 minutes
  keyGenerator: (req, res) => 'global_otp', // Same key for everyone
  message: {
    success: false,
    message: 'System is busy. Please try again after 10 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation middleware
const validateRegistration = (role) => {
  const validations = [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
  ];

  switch (role) {
    case 'customer':
      validations.push(
        body('name').notEmpty().withMessage('Name is required'),
        body('phone').isMobilePhone('en-IN').withMessage('Valid phone number is required')
      );
      break;
    case 'vendor':
      validations.push(
        body('name').notEmpty().withMessage('Name is required'),
        body('phone').isMobilePhone('en-IN').withMessage('Valid phone number is required'),
        body('restaurantName').notEmpty().withMessage('Restaurant name is required')
      );
      break;
    case 'delivery':
      validations.push(
        body('name').notEmpty().withMessage('Name is required'),
        body('phone').isMobilePhone('en-IN').withMessage('Valid phone number is required'),
        body('vehicleNumber').notEmpty().withMessage('Vehicle number is required')
      );
      break;
    case 'admin':
      validations.push(
        body('name').notEmpty().withMessage('Name is required')
      );
      break;
  }

  return validations;
};

const validateLogin = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

// Customer Routes (Email-based - kept for backward compatibility)
router.post('/customer/register', validateRegistration('customer'), authController.registerCustomer);
router.post('/customer/login', validateLogin, authController.loginCustomer);

// Customer Phone-based OTP Routes
router.post('/customer/send-login-otp', globalOtpLimiter, otpLimiter, [
  body('phone').notEmpty().withMessage('Phone number is required')
], authController.sendCustomerLoginOTP);

router.post('/customer/verify-login-otp', verifyLimiter, [
  body('phone').notEmpty().withMessage('Phone number is required'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
], authController.verifyCustomerLoginOTP);

router.post('/customer/send-registration-otp', globalOtpLimiter, otpLimiter, [
  body('name').notEmpty().withMessage('Name is required'),
  body('phone').notEmpty().withMessage('Phone number is required')
], authController.sendCustomerRegistrationOTP);

router.post('/customer/verify-registration-otp', verifyLimiter, [
  body('phone').notEmpty().withMessage('Phone number is required'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
], authController.verifyCustomerRegistrationOTP);

// Vendor Routes
router.post('/vendor/register', validateRegistration('vendor'), authController.registerVendor);
router.post('/vendor/login', verifyLimiter, validateLogin, authController.loginVendor);

// Delivery Routes
router.post('/delivery/register', validateRegistration('delivery'), authController.registerDelivery);
router.post('/delivery/login', verifyLimiter, validateLogin, authController.loginDelivery);

// Admin Routes (registration restricted strictly to Super Admin)
router.post('/admin/register', verifyToken, getUser, requireSuperAdmin, validateRegistration('admin'), authController.registerAdmin);
router.post('/admin/login', verifyLimiter, validateLogin, authController.loginAdmin);

// PIN-based login (rate-limited; requires env secret for admin)
router.post('/pin-login', verifyLimiter, [
  body('pin').isLength({ min: 4, max: 6 }).withMessage('PIN must be 4-6 digits'),
  body('role').isIn(['vendor', 'delivery', 'admin']).withMessage('Valid role is required')
], authController.loginWithPIN);

// Forgot/Reset Password (all roles except admin)
router.post('/forgot-password', globalOtpLimiter, otpLimiter, authController.forgotPassword);
router.post('/reset-password', verifyLimiter, authController.resetPassword);

// Email Verification (all roles except admin)
router.post('/send-verification-otp', globalOtpLimiter, otpLimiter, authController.sendVerificationOTP);
router.post('/verify-email-otp', verifyLimiter, authController.verifyEmailOTP);

// Registration OTP APIs
router.post('/send-registration-otp', globalOtpLimiter, otpLimiter, authController.sendRegistrationOTP);
router.post('/verify-registration-otp', verifyLimiter, [
  body('email').isEmail().withMessage('Valid email is required'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
], authController.verifyRegistrationOTP);

// Token validation (protected route)
router.get('/validate-token', verifyToken, authController.validateToken);

// Health check for auth routes
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Auth routes are working',
    timestamp: new Date().toISOString()
  });
});

module.exports = router; 