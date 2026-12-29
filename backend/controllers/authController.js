const { forgotPassword, resetPassword, sendVerificationOTP, verifyEmailOTP } = require('./auth/passwordAuth');
const { sendRegistrationOTP, verifyRegistrationOTP } = require('./auth/registrationAuth');
const {
  registerCustomer,
  loginCustomer,
  sendCustomerLoginOTP,
  verifyCustomerLoginOTP,
  sendCustomerRegistrationOTP,
  verifyCustomerRegistrationOTP
} = require('./auth/customerAuth');
const { registerVendor, loginVendor } = require('./auth/vendorAuth');
const { registerDelivery, loginDelivery } = require('./auth/deliveryAuth');
const { registerAdmin, loginAdmin, loginWithPIN, validateToken } = require('./auth/adminAuth');

module.exports = {
  forgotPassword,
  resetPassword,
  sendVerificationOTP,
  verifyEmailOTP,
  sendRegistrationOTP,
  verifyRegistrationOTP,
  registerCustomer,
  loginCustomer,
  sendCustomerLoginOTP,
  verifyCustomerLoginOTP,
  sendCustomerRegistrationOTP,
  verifyCustomerRegistrationOTP,
  registerVendor,
  loginVendor,
  registerDelivery,
  loginDelivery,
  registerAdmin,
  loginAdmin,
  loginWithPIN,
  validateToken
};
