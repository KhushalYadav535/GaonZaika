const { sendVerificationOTP, sendPasswordResetOTP } = require('../../utils/emailService');
const { generateSecureOTP, getModelByRole } = require('./shared');

// Forgot Password (send OTP)
exports.forgotPassword = async (req, res) => {
  try {
    const { email, role } = req.body;
    if (!email || !role) {
      return res.status(400).json({ success: false, message: 'Email and role are required.' });
    }
    if (role === 'admin') {
      return res.status(400).json({ success: false, message: 'Password reset not allowed for admin.' });
    }
    const Model = getModelByRole(role);
    if (!Model) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    const user = await Model.findOne({ email });
    if (!user) {
      // Always respond with success for security
      return res.json({ success: true, message: 'If this email exists, an OTP has been sent.' });
    }
    // Generate OTP
    const otp = generateSecureOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min
    user.resetPasswordOTP = { code: otp, expiresAt };
    await user.save();
    // Send OTP via email
    try {
      await sendPasswordResetOTP(email, otp);
    } catch (e) {
      // Log but don't fail
      console.error('Error sending password reset OTP email:', e);
    }
    return res.json({ success: true, message: 'If this email exists, an OTP has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Failed to process request.' });
  }
};

// Reset Password (verify OTP)
exports.resetPassword = async (req, res) => {
  try {
    const { email, role, otp, newPassword } = req.body;
    if (!email || !role || !otp || !newPassword) {
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }
    if (role === 'admin') {
      return res.status(400).json({ success: false, message: 'Password reset not allowed for admin.' });
    }
    const Model = getModelByRole(role);
    if (!Model) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    const user = await Model.findOne({ email });
    if (!user || !user.resetPasswordOTP || !user.resetPasswordOTP.code) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
    }
    if (user.resetPasswordOTP.code !== otp || new Date() > user.resetPasswordOTP.expiresAt) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
    }
    user.password = newPassword; // Password hashing should be in pre-save
    user.resetPasswordOTP = undefined;
    await user.save();
    return res.json({ success: true, message: 'Password reset successful.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
};

// Send Email Verification OTP
exports.sendVerificationOTP = async (req, res) => {
  try {
    const { email, role } = req.body;
    if (!email || !role) {
      return res.status(400).json({ success: false, message: 'Email and role are required.' });
    }
    if (role === 'admin') {
      return res.status(400).json({ success: false, message: 'Email verification not allowed for admin.' });
    }
    const Model = getModelByRole(role);
    if (!Model) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    const user = await Model.findOne({ email });
    if (!user) {
      // Always respond with success for security
      return res.json({ success: true, message: 'If this email exists, a verification OTP has been sent.' });
    }
    if (user.isEmailVerified) {
      return res.json({ success: true, message: 'Email is already verified.' });
    }
    // Generate OTP
    const otp = generateSecureOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min
    user.emailVerificationOTP = { code: otp, expiresAt };
    await user.save();
    // Send OTP via email
    try {
      await sendVerificationOTP(email, otp);
    } catch (e) {
      // Log but don't fail
      console.error('Error sending verification OTP email:', e);
    }
    return res.json({ success: true, message: 'If this email exists, a verification OTP has been sent.' });
  } catch (error) {
    console.error('Send verification OTP error:', error);
    res.status(500).json({ success: false, message: 'Failed to process request.' });
  }
};

// Verify Email OTP
exports.verifyEmailOTP = async (req, res) => {
  try {
    const { email, role, otp } = req.body;
    if (!email || !role || !otp) {
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }
    if (role === 'admin') {
      return res.status(400).json({ success: false, message: 'Email verification not allowed for admin.' });
    }
    const Model = getModelByRole(role);
    if (!Model) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    const user = await Model.findOne({ email });
    if (!user || !user.emailVerificationOTP || !user.emailVerificationOTP.code) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
    }
    if (user.emailVerificationOTP.code !== otp || new Date() > user.emailVerificationOTP.expiresAt) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
    }
    user.isEmailVerified = true;
    user.emailVerificationOTP = undefined;
    await user.save();
    return res.json({ success: true, message: 'Email verified successfully.' });
  } catch (error) {
    console.error('Verify email OTP error:', error);
    res.status(500).json({ success: false, message: 'Failed to verify email.' });
  }
};
