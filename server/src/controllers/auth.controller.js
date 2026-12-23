const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { sendOtpEmail } = require('../utils/sendEmail');

// Constants
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME_MS = 15 * 60 * 1000; // 15 minutes
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;

// Email regex for validation
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Strong password regex (8-64 chars, upper, lower, digit, special)
const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,64}$/;

const generateToken = (userId) => {
  return jwt.sign({ sub: userId, userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || process.env.JWT_EXPIRE || '15m',
  });
};

const generateRefreshToken = (userId) => {
  return jwt.sign(
    { sub: userId, type: 'refresh' },
    process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  );
};

exports.register = async (req, res) => {
  try {
    const { email, mobile, password, firstName, lastName, role, organization, plant, port } = req.body;

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Create user with isActive: false (pending approval)
    const user = await User.create({
      email,
      password,
      firstName,
      lastName,
      role: role || 'central-logistics-planner',
      isActive: false, // Requires admin approval
      metadata: {
        phone: mobile,
        department: organization,
      },
      plantAccess: plant ? [plant] : [],
      portAccess: port ? [port] : [],
    });

    // Don't generate tokens for unapproved users
    // Just return success message
    res.status(201).json({
      success: true,
      message: 'Registration submitted successfully. Your account is pending approval.',
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`,
        role: user.role,
        isActive: user.isActive,
        portAccess: user.portAccess || [],
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email })
      .select('+password')
      .populate('roles', 'name displayName permissions');

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is inactive' });
    }

    user.lastLogin = Date.now();
    await user.save();

    const accessToken = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    console.log('=== LOGIN DEBUG ===');
    console.log('User email:', user.email);
    console.log('User role:', user.role);
    console.log('User roles array:', user.roles);
    console.log('==================');

    res.json({
      success: true,
      token: accessToken, // For backward compatibility
      accessToken,
      refreshToken,
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`,
        role: user.role,
        roles: user.roles || [],
        plantAccess: user.plantAccess || [],
        portAccess: user.portAccess || [],
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.logout = async (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
};


exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({ message: 'Refresh token is required' });
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = jwt.verify(
        refreshToken,
        process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET
      );
    } catch (err) {
      return res.status(401).json({ message: 'Invalid or expired refresh token' });
    }

    // Get user
    const userId = decoded.sub || decoded.userId;
    const user = await User.findById(userId).populate('roles', 'name displayName permissions');

    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'User not found or inactive' });
    }

    // Generate new access token
    const accessToken = generateToken(user._id);

    res.json({
      success: true,
      accessToken,
      token: accessToken, // For backward compatibility
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`,
        role: user.role,
        roles: user.roles || [],
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


/**
 * Forgot Password - Send OTP to email
 */
exports.forgotPassword = async (req, res) => {
  try {
    console.log('=== FORGOT PASSWORD REQUEST ===');
    console.log('Request body:', req.body);

    const { email } = req.body;

    // Validate email
    if (!email || !emailRegex.test(email.trim().toLowerCase())) {
      console.log('Invalid email format:', email);
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    console.log('Looking for user with email:', normalizedEmail);

    const user = await User.findOne({ email: normalizedEmail });

    // Don't reveal if user exists (security best practice)
    if (!user) {
      console.log('User not found for email:', normalizedEmail);
      return res.status(200).json({
        success: true,
        message: 'If this email exists, an OTP has been sent for password reset.'
      });
    }

    console.log('User found:', user.email, user.firstName);

    // Generate secure 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    console.log('Generated OTP:', otp);

    // Store OTP hash and expiry
    user.resetOtpHash = otpHash;
    user.resetOtpExpiresAt = Date.now() + OTP_EXPIRY_MS;
    user.resetOtpAttempts = 0;
    await user.save();

    console.log('OTP saved to database');

    // Send OTP email using the new utility
    try {
      console.log('Attempting to send OTP email...');
      await sendOtpEmail({
        email: user.email,
        otp: otp,
        firstName: user.firstName,
        type: 'password_reset'
      });
      console.log(`✓ Password reset OTP sent to ${user.email}`);
    } catch (emailError) {
      console.error('Failed to send OTP email:', emailError.message);
      console.error('Full error:', emailError);
      // Always log OTP in development for debugging
      console.log(`[DEV] OTP for ${user.email}: ${otp}`);
    }

    res.status(200).json({
      success: true,
      message: 'If this email exists, an OTP has been sent for password reset.'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Server error. Please try again later.' });
  }
};

/**
 * Reset Password - Verify OTP and set new password
 */
exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    // Validate required fields
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Email, OTP, and new password are required' });
    }

    // Validate email format
    if (!emailRegex.test(email.trim().toLowerCase())) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    // Validate OTP format (6 digits)
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'OTP must be 6 digits' });
    }

    // Validate password strength
    if (!strongPasswordRegex.test(newPassword)) {
      return res.status(400).json({
        message: 'Password must be 8-64 characters with at least one uppercase, lowercase, number, and special character (@$!%*?&#)'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+resetOtpHash');

    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
      return res.status(400).json({ message: 'Invalid or expired OTP. Please request a new one.' });
    }

    // Check OTP expiry
    if (user.resetOtpExpiresAt < Date.now()) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    // Check max attempts
    if (user.resetOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({ message: 'Too many failed attempts. Please request a new OTP.' });
    }

    // Verify OTP
    const isOtpValid = await bcrypt.compare(otp, user.resetOtpHash);

    if (!isOtpValid) {
      user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: 'Invalid OTP. Please try again.' });
    }

    // OTP is valid - update password
    user.password = newPassword; // Will be hashed by pre-save hook
    user.resetOtpHash = undefined;
    user.resetOtpExpiresAt = undefined;
    user.resetOtpAttempts = undefined;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now login with your new password.'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Server error. Please try again later.' });
  }
};

/**
 * Resend OTP - Generate and send new OTP
 */
exports.resendOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !emailRegex.test(email.trim().toLowerCase())) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Don't reveal if user exists
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If this email exists, a new OTP has been sent.'
      });
    }

    // Generate new OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    user.resetOtpHash = otpHash;
    user.resetOtpExpiresAt = Date.now() + OTP_EXPIRY_MS;
    user.resetOtpAttempts = 0;
    await user.save();

    // Send OTP email using the new utility
    try {
      await sendOtpEmail({
        email: user.email,
        otp: otp,
        firstName: user.firstName,
        type: 'password_reset'
      });
      console.log(`✓ New OTP sent to ${user.email}`);
    } catch (emailError) {
      console.error('Failed to send OTP email:', emailError);
      if (process.env.NODE_ENV === 'development') {
        console.log(`[DEV] New OTP for ${user.email}: ${otp}`);
      }
    }

    res.status(200).json({
      success: true,
      message: 'If this email exists, a new OTP has been sent.'
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({ message: 'Server error. Please try again later.' });
  }
};
