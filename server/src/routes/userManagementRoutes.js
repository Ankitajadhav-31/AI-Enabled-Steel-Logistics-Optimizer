const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Role = require('../models/Role');
const AuditLog = require('../models/AuditLog');
const { requireAuth, requirePermission } = require('../middleware/auth.middleware');

/**
 * @route   GET /api/user-management/users
 * @desc    Get all users (Admin/Super-Admin only)
 * @access  Private
 */
router.get('/users', requireAuth, requirePermission('user:view'), async (req, res) => {
    try {
        const users = await User.find()
            .populate('roles', 'name displayName permissions')
            .select('-password -refreshTokens -twoFASecret')
            .sort({ createdAt: -1 });

        res.json({ success: true, users });
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ message: 'Failed to fetch users', error: error.message });
    }
});

/**
 * @route   POST /api/user-management/users
 * @desc    Create new user (Admin/Super-Admin only)
 * @access  Private
 */
router.post('/users', requireAuth, requirePermission('user:create'), async (req, res) => {
    try {
        const { email, password, firstName, lastName, role, roles, plantAccess, portAccess } = req.body;

        // Validation
        if (!email || !password || !firstName || !lastName) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ message: 'User with this email already exists' });
        }

        // Get role IDs
        let roleIds = [];
        if (roles && roles.length > 0) {
            roleIds = roles;
        } else if (role) {
            const roleDoc = await Role.findOne({ name: role });
            if (roleDoc) {
                roleIds = [roleDoc._id];
            }
        }

        // Create user
        const newUser = await User.create({
            email: email.toLowerCase(),
            password,
            firstName,
            lastName,
            role: role || 'planner',
            roles: roleIds,
            plantAccess: plantAccess || [],
            portAccess: portAccess || [],
            isActive: true
        });

        // Log action
        await AuditLog.log({
            userId: req.userId,
            action: 'user.create',
            resourceType: 'User',
            resourceId: newUser._id,
            details: { email, role, plantAccess, portAccess },
            ip: req.ip,
            userAgent: req.get('user-agent')
        });

        // Return user without password
        const userResponse = await User.findById(newUser._id)
            .populate('roles', 'name displayName')
            .select('-password -refreshTokens');

        res.status(201).json({
            success: true,
            message: 'User created successfully',
            user: userResponse
        });
    } catch (error) {
        console.error('Error creating user:', error);
        res.status(500).json({ message: 'Failed to create user', error: error.message });
    }
});

/**
 * @route   PUT /api/user-management/users/:id
 * @desc    Update user (Admin/Super-Admin only)
 * @access  Private
 */
router.put('/users/:id', requireAuth, requirePermission('user:edit'), async (req, res) => {
    try {
        const { firstName, lastName, role, roles, plantAccess, portAccess, isActive } = req.body;

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const before = {
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            plantAccess: user.plantAccess,
            portAccess: user.portAccess,
            isActive: user.isActive
        };

        // Update fields
        if (firstName) user.firstName = firstName;
        if (lastName) user.lastName = lastName;
        if (role) user.role = role;
        if (roles) user.roles = roles;
        if (plantAccess !== undefined) user.plantAccess = plantAccess;
        if (portAccess !== undefined) user.portAccess = portAccess;
        if (isActive !== undefined) user.isActive = isActive;

        await user.save();

        // Log action
        await AuditLog.log({
            userId: req.userId,
            action: 'user.update',
            resourceType: 'User',
            resourceId: user._id,
            changes: { before, after: req.body },
            ip: req.ip,
            userAgent: req.get('user-agent')
        });

        const updatedUser = await User.findById(user._id)
            .populate('roles', 'name displayName')
            .select('-password -refreshTokens');

        res.json({
            success: true,
            message: 'User updated successfully',
            user: updatedUser
        });
    } catch (error) {
        console.error('Error updating user:', error);
        res.status(500).json({ message: 'Failed to update user', error: error.message });
    }
});

/**
 * @route   DELETE /api/user-management/users/:id
 * @desc    Deactivate user (Super-Admin only)
 * @access  Private
 */
router.delete('/users/:id', requireAuth, requirePermission('user:delete'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Don't allow deleting yourself
        if (user._id.toString() === req.userId.toString()) {
            return res.status(400).json({ message: 'Cannot deactivate your own account' });
        }

        user.isActive = false;
        await user.save();

        // Log action
        await AuditLog.log({
            userId: req.userId,
            action: 'user.deactivate',
            resourceType: 'User',
            resourceId: user._id,
            details: { email: user.email },
            ip: req.ip,
            userAgent: req.get('user-agent')
        });

        res.json({
            success: true,
            message: 'User deactivated successfully'
        });
    } catch (error) {
        console.error('Error deactivating user:', error);
        res.status(500).json({ message: 'Failed to deactivate user', error: error.message });
    }
});

/**
 * @route   GET /api/user-management/roles
 * @desc    Get all roles
 * @access  Private
 */
router.get('/roles', requireAuth, async (req, res) => {
    try {
        // Get user's role to determine what roles they can see
        const currentUser = await User.findById(req.userId).populate('roles');
        const isSuperAdmin = currentUser.role === 'super-admin' ||
            currentUser.roles?.some(r => r.name === 'super-admin');

        let roles;
        if (isSuperAdmin) {
            // Super admin can see all roles
            roles = await Role.find({ isActive: true }).sort({ level: -1 });
        } else {
            // Others cannot see super-admin role
            roles = await Role.find({
                isActive: true,
                name: { $ne: 'super-admin' }
            }).sort({ level: -1 });
        }

        res.json({ success: true, roles });
    } catch (error) {
        console.error('Error fetching roles:', error);
        res.status(500).json({ message: 'Failed to fetch roles', error: error.message });
    }
});

/**
 * @route   GET /api/user-management/plants
 * @desc    Get all plants for access control
 * @access  Private
 */
router.get('/plants', requireAuth, async (req, res) => {
    try {
        const Plant = require('../models/Plant');
        const plants = await Plant.find({ isActive: true })
            .select('code name location')
            .sort({ name: 1 });

        res.json({ success: true, plants });
    } catch (error) {
        console.error('Error fetching plants:', error);
        res.status(500).json({ message: 'Failed to fetch plants', error: error.message });
    }
});

/**
 * @route   GET /api/user-management/ports
 * @desc    Get all ports for access control
 * @access  Private
 */
router.get('/ports', requireAuth, async (req, res) => {
    try {
        const Port = require('../models/Port');
        const ports = await Port.find({ isActive: true })
            .select('code name location')
            .sort({ name: 1 });

        res.json({ success: true, ports });
    } catch (error) {
        console.error('Error fetching ports:', error);
        res.status(500).json({ message: 'Failed to fetch ports', error: error.message });
    }
});

module.exports = router;
