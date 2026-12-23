/**
 * Authentication & Authorization Middleware
 * This is a wrapper/alias file for backward compatibility
 * The main implementation is in auth.middleware.js
 */

const authMiddleware = require('./auth.middleware');

// Export with both naming conventions
module.exports = {
  // New naming convention
  authenticate: authMiddleware.protect,
  authorize: authMiddleware.authorize,

  // Existing naming convention
  protect: authMiddleware.protect,
  requireAuth: authMiddleware.requireAuth,
  requirePermission: authMiddleware.requirePermission
};
