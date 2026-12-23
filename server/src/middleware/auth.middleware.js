const jwt = require('jsonwebtoken');
const User = require('../models/User');

exports.protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized to access this route' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Handle both old (userId) and new (sub) token formats
    const userId = decoded.sub || decoded.userId;

    // Get user without populating roles (for backward compatibility)
    // The Role model may not be registered yet
    req.user = await User.findById(userId).select('-password');

    if (!req.user || !req.user.isActive) {
      return res.status(401).json({ message: 'User not found or inactive' });
    }

    req.userId = userId;

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(401).json({ message: 'Not authorized to access this route' });
  }
};

exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `User role ${req.user.role} is not authorized to access this route`,
      });
    }
    next();
  };
};

// Alias for protect (for backward compatibility)
exports.requireAuth = exports.protect;

// Permission-based authorization
exports.requirePermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Not authenticated' });
      }

      // Super admin has all permissions
      if (req.user.role === 'super-admin') {
        return next();
      }

      // Check if user has the required permission
      // This is a simplified check - you may want to implement more sophisticated permission checking
      const userPermissions = req.user.permissions || [];

      // Also check role-based permissions if roles are populated
      if (req.user.roles && Array.isArray(req.user.roles)) {
        for (const role of req.user.roles) {
          if (role.permissions && role.permissions.includes(permission)) {
            return next();
          }
        }
      }

      // Check direct user permissions
      if (userPermissions.includes(permission)) {
        return next();
      }

      // Check if permission matches role-based access
      const [resource, action] = permission.split(':');

      // Admin role has most permissions
      if (req.user.role === 'admin' && !['user:delete', 'role:manage'].includes(permission)) {
        return next();
      }

      // Manager role has view and edit permissions
      if (req.user.role === 'manager' && ['view', 'edit'].includes(action)) {
        return next();
      }

      return res.status(403).json({
        message: `Permission denied. Required permission: ${permission}`,
      });
    } catch (error) {
      console.error('Permission check error:', error);
      return res.status(500).json({ message: 'Error checking permissions' });
    }
  };
};
