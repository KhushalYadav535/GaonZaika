const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Customer = require('../../models/Customer');
const Vendor = require('../../models/Vendor');
const DeliveryPerson = require('../../models/DeliveryPerson');

// Play Store reviewer test account (strictly restricted to this phone only)
const PLAY_STORE_REVIEWER_PHONE = '+919005754137';

const generateSecureOTP = () => crypto.randomInt(100000, 1000000).toString();
const generateSecurePassword = () => crypto.randomBytes(16).toString('hex');

const safeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const respondSmsFailure = (res, smsResult) => {
  return res.status(500).json({
    success: false,
    message: smsResult.userMessage || 'Failed to send OTP. Please try again.',
    errorCode: smsResult.errorCode
  });
};

// Generate JWT Token
const generateToken = (userId, role) => {
  return jwt.sign(
    { id: userId, role: role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Helper to get model by role
const getModelByRole = (role) => {
  if (role === 'customer') return Customer;
  if (role === 'vendor') return Vendor;
  if (role === 'delivery') return DeliveryPerson;
  return null;
};

module.exports = {
  PLAY_STORE_REVIEWER_PHONE,
  generateSecureOTP,
  generateSecurePassword,
  safeEqual,
  respondSmsFailure,
  generateToken,
  getModelByRole
};
