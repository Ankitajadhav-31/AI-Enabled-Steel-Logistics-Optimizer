const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { requireAuth } = require('../middleware/auth');

// Helper to generate tokens
const generateAccessToken = (userId) => {
    return jwt.sign(
        { sub: userId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
    );
};

const generateRefreshToken = (userId) => {
    return jwt.sign(
        { sub: userId, type: 'refresh' },
        process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET,
        { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
    );
};

/**
 * @route   POST /api/auth/login
 * @desc    Login user and return tokens
 * @access  Public
 */
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        // Find user with password field
        const user = await User.findOne({ email: email.toLowerCase() })
            .select('+password')
            .populate('roles');

        if (!user) {
            await AuditLog.log({
                userId: null,
                action: 'login.failed',
                resourceType: 'User',
                details: { email, reason: 'User not found' },
                ip: req.ip,
                userAgent: req.get('user-agent'),
                status: 'failure'
            });
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Check if account is locked
        if (user.isLocked()) {
            await AuditLog.log({
                userId: user._id,
                action: 'login.failed',
                resourceType: 'User',
                details: { email, reason: 'Account locked' },
                ip: req.ip,
                userAgent: req.get('user-agent'),
                status: 'failure'
            });
            return res.status(423).json({
                message: 'Account is locked due to too many failed login attempts. Please try again later.'
            });
        }

        // Check if account is active
        if (!user.isActive) {
            await AuditLog.log({
                userId: user._id,
                action: 'login.failed',
                resourceType: 'User',
                details: { email, reason: 'Account disabled' },
                ip: req.ip,
                userAgent: req.get('user-agent'),
                status: 'failure'
            });
            return res.status(403).json({ message: 'Account is disabled' });
        }

        // Verify password
        const isPasswordValid = await user.comparePassword(password);

        if (!isPasswordValid) {
            await user.incLoginAttempts();
            await AuditLog.log({
                userId: user._id,
                action: 'login.failed',
                resourceType: 'User',
                details: { email, reason: 'Invalid password' },
                ip: req.ip,
                userAgent: req.get('user-agent'),
                status: 'failure'
            });
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Reset login attempts on successful login
        if (user.loginAttempts > 0) {
            await user.resetLoginAttempts();
        }

        // Generate tokens
        const accessToken = generateAccessToken(user._id);
        const refreshToken = generateRefreshToken(user._id);

        // Store refresh token
        user.refreshTokens.push({
            token: refreshToken,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
            ip: req.ip,
            userAgent: req.get('user-agent')
        });

        // Keep only last 5 refresh tokens
        if (user.refreshTokens.length > 5) {
            user.refreshTokens = user.refreshTokens.slice(-5);
        }

        user.lastLogin = new Date();
        await user.save();

        // Log successful login
        await AuditLog.log({
            userId: user._id,
            action: 'login.success',
            resourceType: 'User',
            details: { email },
            ip: req.ip,
            userAgent: req.get('user-agent'),
            status: 'success'
        });

        // Return user data without sensitive fields
        const userData = {
            id: user._id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            fullName: user.fullName,
            role: user.role,
            roles: user.roles,
            plantAccess: user.plantAccess,
            portAccess: user.portAccess,
            preferences: user.preferences
        };

        res.json({
            message: 'Login successful',
            accessToken,
            refreshToken,
            user: userData
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Login failed', error: error.message });
    }
});

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token using refresh token
 * @access  Public
 */
router.post('/refresh', async (req, res) => {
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

        // Find user and check if refresh token exists
        const user = await User.findById(decoded.sub).populate('roles');

        if (!user || !user.isActive) {
            return res.status(401).json({ message: 'User not found or inactive' });
        }

        const tokenExists = user.refreshTokens.some(t => t.token === refreshToken);

        if (!tokenExists) {
            return res.status(401).json({ message: 'Refresh token not found' });
        }

        // Generate new access token
        const accessToken = generateAccessToken(user._id);

        res.json({
            accessToken,
            user: {
                id: user._id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                roles: user.roles
            }
        });
    } catch (error) {
        console.error('Token refresh error:', error);
        res.status(500).json({ message: 'Token refresh failed' });
    }
});

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user and revoke refresh token
 * @access  Private
 */
router.post('/logout', requireAuth, async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (refreshToken) {
            // Remove specific refresh token
            await User.updateOne(
                { _id: req.userId },
                { $pull: { refreshTokens: { token: refreshToken } } }
            );
        }

        await AuditLog.log({
            userId: req.userId,
            action: 'logout',
            resourceType: 'User',
            ip: req.ip,
            userAgent: req.get('user-agent'),
            status: 'success'
        });

        res.json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ message: 'Logout failed' });
    }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current user info
 * @access  Private
 */
router.get('/me', requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
            .populate('roles')
            .select('-password -refreshTokens -twoFASecret');

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({ user });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ message: 'Failed to get user info' });
    }
});

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Request password reset
 * @access  Public
 */
router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: 'Email is required' });
        }

        const user = await User.findOne({ email: email.toLowerCase() });

        if (!user) {
            // Don't reveal if user exists
            return res.json({ message: 'If the email exists, a reset link has been sent' });
        }

        // Generate reset token
        const resetToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        user.resetPasswordExpires = Date.now() + 3600000; // 1 hour

        await user.save();

        await AuditLog.log({
            userId: user._id,
            action: 'password.reset.requested',
            resourceType: 'User',
            ip: req.ip,
            userAgent: req.get('user-agent')
        });

        // TODO: Send email with reset link
        // const resetUrl = `${req.protocol}://${req.get('host')}/reset-password/${resetToken}`;
        // await sendEmail({ to: user.email, subject: 'Password Reset', resetUrl });

        res.json({ message: 'If the email exists, a reset link has been sent' });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ message: 'Failed to process request' });
    }
});

/**
 * @route   POST /api/auth/reset-password
 * @desc    Reset password with token
 * @access  Public
 */
router.post('/reset-password', async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({ message: 'Token and password are required' });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired reset token' });
        }

        // Update password
        user.password = password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        user.refreshTokens = []; // Invalidate all sessions

        await user.save();

        await AuditLog.log({
            userId: user._id,
            action: 'password.reset.completed',
            resourceType: 'User',
            ip: req.ip,
            userAgent: req.get('user-agent')
        });

        res.json({ message: 'Password reset successful' });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ message: 'Failed to reset password' });
    }
});

module.exports = router;
