/**
 * Audit Logs API Routes
 * Handles audit trail queries and compliance reporting
 */

const express = require('express');
const router = express.Router();
const AuditLog = require('../models/AuditLog');
const { v4: uuidv4 } = require('uuid');

// Create audit log entry
router.post('/', async (req, res) => {
    try {
        const logData = {
            auditId: `AUDIT-${Date.now()}-${uuidv4().slice(0, 8)}`,
            actorUserId: req.body.actorUserId || 'system',
            actorRole: req.body.actorRole || 'system',
            actionType: req.body.actionType,
            targetType: req.body.targetType,
            targetId: req.body.targetId,
            timestamp: new Date(),
            details: req.body.details || {},
            ip: req.body.ip || req.ip || '0.0.0.0',
            userAgent: req.body.userAgent || req.get('user-agent'),
            sessionId: req.body.sessionId,
            metadata: req.body.metadata || {}
        };

        const auditLog = new AuditLog(logData);
        await auditLog.save();

        res.status(201).json({
            success: true,
            data: auditLog
        });
    } catch (error) {
        console.error('Error creating audit log:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get audit logs with filters
router.get('/', async (req, res) => {
    try {
        const {
            actorUserId,
            actionType,
            targetType,
            targetId,
            severity,
            category,
            startDate,
            endDate,
            limit = 100,
            skip = 0
        } = req.query;

        const query = {};

        if (actorUserId) query.actorUserId = actorUserId;
        if (actionType) query.actionType = actionType;
        if (targetType) query.targetType = targetType;
        if (targetId) query.targetId = targetId;
        if (severity) query.severity = severity;
        if (category) query.category = category;

        if (startDate || endDate) {
            query.timestamp = {};
            if (startDate) query.timestamp.$gte = new Date(startDate);
            if (endDate) query.timestamp.$lte = new Date(endDate);
        }

        const logs = await AuditLog.find(query)
            .sort({ timestamp: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(skip));

        const total = await AuditLog.countDocuments(query);

        res.json({
            success: true,
            data: logs,
            pagination: {
                total,
                limit: parseInt(limit),
                skip: parseInt(skip),
                hasMore: total > parseInt(skip) + parseInt(limit)
            }
        });
    } catch (error) {
        console.error('Error fetching audit logs:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get audit logs by user
router.get('/user/:userId', async (req, res) => {
    try {
        const { actionType, startDate, endDate, limit } = req.query;

        const options = {
            actionType,
            limit: limit ? parseInt(limit) : 100
        };

        if (startDate || endDate) {
            options.dateRange = {};
            if (startDate) options.dateRange.start = startDate;
            if (endDate) options.dateRange.end = endDate;
        }

        const logs = await AuditLog.findByUser(req.params.userId, options);

        res.json({
            success: true,
            data: logs
        });
    } catch (error) {
        console.error('Error fetching user audit logs:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get audit logs by target
router.get('/target/:targetType/:targetId', async (req, res) => {
    try {
        const { actionType, limit } = req.query;

        const options = {
            actionType,
            limit: limit ? parseInt(limit) : 50
        };

        const logs = await AuditLog.findByTarget(
            req.params.targetType,
            req.params.targetId,
            options
        );

        res.json({
            success: true,
            data: logs
        });
    } catch (error) {
        console.error('Error fetching target audit logs:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get action statistics
router.get('/stats/actions', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const dateRange = {};
        if (startDate) dateRange.start = startDate;
        if (endDate) dateRange.end = endDate;

        const stats = await AuditLog.getActionStats(dateRange);

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Error fetching action stats:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get compliance report
router.get('/compliance/report', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        const query = {
            category: 'COMPLIANCE'
        };

        if (startDate || endDate) {
            query.timestamp = {};
            if (startDate) query.timestamp.$gte = new Date(startDate);
            if (endDate) query.timestamp.$lte = new Date(endDate);
        }

        const logs = await AuditLog.find(query)
            .sort({ timestamp: -1 })
            .limit(1000);

        // Group by action type
        const summary = logs.reduce((acc, log) => {
            if (!acc[log.actionType]) {
                acc[log.actionType] = {
                    count: 0,
                    users: new Set()
                };
            }
            acc[log.actionType].count++;
            acc[log.actionType].users.add(log.actorUserId);
            return acc;
        }, {});

        // Convert sets to arrays
        Object.keys(summary).forEach(key => {
            summary[key].uniqueUsers = summary[key].users.size;
            delete summary[key].users;
        });

        res.json({
            success: true,
            data: {
                totalLogs: logs.length,
                summary,
                logs: logs.slice(0, 100) // Return first 100 for details
            }
        });
    } catch (error) {
        console.error('Error generating compliance report:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
