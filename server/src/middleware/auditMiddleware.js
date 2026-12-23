/**
 * Audit Middleware
 * Automatically logs API requests for auditing
 */

const AuditService = require('../services/auditService');

/**
 * Middleware to automatically audit certain API actions
 */
const auditMiddleware = (actionType, targetType) => {
    return async (req, res, next) => {
        // Store original send function
        const originalSend = res.send;

        // Override send function to capture response
        res.send = function (data) {
            // Only log successful operations (2xx status codes)
            if (res.statusCode >= 200 && res.statusCode < 300) {
                // Extract user info from request (assuming auth middleware sets req.user)
                const userId = req.user?.userId || req.body?.userId || 'anonymous';
                const userRole = req.user?.role || req.body?.userRole || 'unknown';

                // Extract target ID from params or body
                const targetId = req.params?.id ||
                    req.params?.planId ||
                    req.params?.runId ||
                    req.body?.id ||
                    'unknown';

                // Log the action asynchronously (don't wait)
                AuditService.log({
                    actorUserId: userId,
                    actorRole: userRole,
                    actionType,
                    targetType,
                    targetId,
                    details: {
                        method: req.method,
                        path: req.path,
                        query: req.query,
                        body: sanitizeBody(req.body)
                    },
                    ip: req.ip,
                    userAgent: req.get('user-agent'),
                    sessionId: req.session?.id
                }).catch(err => {
                    console.error('Audit logging failed:', err);
                });
            }

            // Call original send
            return originalSend.call(this, data);
        };

        next();
    };
};

/**
 * Sanitize request body to remove sensitive data
 */
function sanitizeBody(body) {
    if (!body) return {};

    const sanitized = { ...body };

    // Remove sensitive fields
    const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'creditCard'];
    sensitiveFields.forEach(field => {
        if (sanitized[field]) {
            sanitized[field] = '[REDACTED]';
        }
    });

    return sanitized;
}

/**
 * Audit decorator for route handlers
 */
const withAudit = (actionType, targetType, handler) => {
    return async (req, res, next) => {
        try {
            // Execute the handler
            await handler(req, res, next);

            // Log after successful execution
            if (res.statusCode >= 200 && res.statusCode < 300) {
                const userId = req.user?.userId || req.body?.userId || 'anonymous';
                const userRole = req.user?.role || req.body?.userRole || 'unknown';
                const targetId = req.params?.id || req.params?.planId || req.params?.runId || req.body?.id || 'unknown';

                AuditService.log({
                    actorUserId: userId,
                    actorRole: userRole,
                    actionType,
                    targetType,
                    targetId,
                    details: {
                        method: req.method,
                        path: req.path,
                        query: req.query
                    },
                    ip: req.ip,
                    userAgent: req.get('user-agent')
                }).catch(err => {
                    console.error('Audit logging failed:', err);
                });
            }
        } catch (error) {
            next(error);
        }
    };
};

module.exports = {
    auditMiddleware,
    withAudit
};
