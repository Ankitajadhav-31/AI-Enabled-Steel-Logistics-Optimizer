/**
 * Alert API Routes
 */

const express = require('express');
const router = express.Router();
const AlertEvent = require('../models/AlertEvent');
const AlertRule = require('../models/AlertRule');
const alertService = require('../services/alertService');
const alertEvaluator = require('../services/alertEvaluator');

// Get open alerts
router.get('/events/open', async (req, res) => {
    try {
        const filters = {
            type: req.query.type,
            severity: req.query.severity,
            resourceId: req.query.resourceId,
            planId: req.query.planId,
            limit: parseInt(req.query.limit) || 100
        };

        const alerts = await alertService.getOpenAlerts(filters);
        res.json({ success: true, alerts, count: alerts.length });
    } catch (error) {
        console.error('Error fetching open alerts:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get alert history
router.get('/events/history', async (req, res) => {
    try {
        const filters = {
            type: req.query.type,
            status: req.query.status,
            resourceId: req.query.resourceId,
            planId: req.query.planId,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
            limit: parseInt(req.query.limit) || 100
        };

        const alerts = await alertService.getAlertHistory(filters);
        res.json({ success: true, alerts, count: alerts.length });
    } catch (error) {
        console.error('Error fetching alert history:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get alert by ID
router.get('/events/:eventId', async (req, res) => {
    try {
        const alert = await AlertEvent.findOne({ eventId: req.params.eventId });
        if (!alert) {
            return res.status(404).json({ success: false, error: 'Alert not found' });
        }
        res.json({ success: true, alert });
    } catch (error) {
        console.error('Error fetching alert:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Acknowledge alert
router.post('/events/:eventId/acknowledge', async (req, res) => {
    try {
        const userId = req.body.userId || req.user?.id || 'SYSTEM';
        const alert = await alertService.acknowledgeAlert(req.params.eventId, userId);
        res.json({ success: true, alert });
    } catch (error) {
        console.error('Error acknowledging alert:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Resolve alert
router.post('/events/:eventId/resolve', async (req, res) => {
    try {
        const userId = req.body.userId || req.user?.id || 'SYSTEM';
        const resolution = req.body.resolution;
        const alert = await alertService.resolveAlert(req.params.eventId, userId, resolution);
        res.json({ success: true, alert });
    } catch (error) {
        console.error('Error resolving alert:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Suppress alert
router.post('/events/:eventId/suppress', async (req, res) => {
    try {
        const userId = req.body.userId || req.user?.id || 'SYSTEM';
        const durationMs = req.body.durationMs || 60 * 60 * 1000; // Default 1 hour
        const alert = await alertService.suppressAlert(req.params.eventId, durationMs, userId);
        res.json({ success: true, alert });
    } catch (error) {
        console.error('Error suppressing alert:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get alert statistics
router.get('/stats', async (req, res) => {
    try {
        const dateRange = {
            start: req.query.startDate,
            end: req.query.endDate
        };
        const stats = await alertService.getAlertStats(dateRange);
        res.json({ success: true, stats });
    } catch (error) {
        console.error('Error fetching alert stats:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Fire manual alert
router.post('/events/fire', async (req, res) => {
    try {
        const result = await alertService.fireAlert(req.body);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error firing alert:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ===== ALERT RULES =====

// Get all rules
router.get('/rules', async (req, res) => {
    try {
        const enabled = req.query.enabled;
        const query = enabled !== undefined ? { enabled: enabled === 'true' } : {};
        const rules = await AlertRule.find(query).sort({ createdAt: -1 });
        res.json({ success: true, rules, count: rules.length });
    } catch (error) {
        console.error('Error fetching rules:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get rule by ID
router.get('/rules/:ruleId', async (req, res) => {
    try {
        const rule = await AlertRule.findOne({ ruleId: req.params.ruleId });
        if (!rule) {
            return res.status(404).json({ success: false, error: 'Rule not found' });
        }
        res.json({ success: true, rule });
    } catch (error) {
        console.error('Error fetching rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Create rule
router.post('/rules', async (req, res) => {
    try {
        const rule = new AlertRule(req.body);
        await rule.save();
        res.json({ success: true, rule });
    } catch (error) {
        console.error('Error creating rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Update rule
router.put('/rules/:ruleId', async (req, res) => {
    try {
        const rule = await AlertRule.findOne({ ruleId: req.params.ruleId });
        if (!rule) {
            return res.status(404).json({ success: false, error: 'Rule not found' });
        }

        Object.assign(rule, req.body);
        await rule.save();
        res.json({ success: true, rule });
    } catch (error) {
        console.error('Error updating rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Delete rule
router.delete('/rules/:ruleId', async (req, res) => {
    try {
        const result = await AlertRule.deleteOne({ ruleId: req.params.ruleId });
        if (result.deletedCount === 0) {
            return res.status(404).json({ success: false, error: 'Rule not found' });
        }
        res.json({ success: true, message: 'Rule deleted' });
    } catch (error) {
        console.error('Error deleting rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Evaluate all rules
router.post('/rules/evaluate', async (req, res) => {
    try {
        const context = req.body.context || {};
        const results = await alertEvaluator.evaluateAllRules(context);
        res.json({ success: true, results });
    } catch (error) {
        console.error('Error evaluating rules:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Evaluate single rule
router.post('/rules/:ruleId/evaluate', async (req, res) => {
    try {
        const rule = await AlertRule.findOne({ ruleId: req.params.ruleId });
        if (!rule) {
            return res.status(404).json({ success: false, error: 'Rule not found' });
        }

        const context = req.body.context || {};
        const result = await alertEvaluator.evaluateRule(rule, context);
        res.json({ success: true, result });
    } catch (error) {
        console.error('Error evaluating rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
