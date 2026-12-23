/**
 * Plan Lifecycle Routes
 */

const express = require('express');
const router = express.Router();
const planLifecycleService = require('../services/planLifecycleService');
const { authenticate, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validation');
const logger = require('../utils/logger');

// Create draft plan
router.post('/plans', authenticate, authorize(['PLANNER', 'MANAGER', 'ADMIN']), async (req, res) => {
    try {
        const { name, planSnapshot, tags, coverage, owners, notes } = req.body;

        const result = await planLifecycleService.createDraft({
            name,
            planSnapshot,
            tags,
            coverage,
            owners,
            notes
        }, req.user.userId);

        res.status(201).json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Create draft failed', { error: error.message, user: req.user.userId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// List plans
router.get('/plans', authenticate, async (req, res) => {
    try {
        const { status, owner, plant, port, tag } = req.query;
        const Plan = require('../models/Plan');

        const query = {};
        if (status) query.status = status;
        if (owner) query.owners = owner;
        if (plant) query['coverage.plants'] = plant;
        if (port) query['coverage.ports'] = port;
        if (tag) query.tags = tag;

        const plans = await Plan.find(query).sort({ lastUpdated: -1 }).limit(100);

        res.json({
            success: true,
            data: plans,
            count: plans.length
        });
    } catch (error) {
        logger.error('List plans failed', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get plan summary
router.get('/plans/:planId', authenticate, async (req, res) => {
    try {
        const Plan = require('../models/Plan');
        const PlanVersion = require('../models/PlanVersion');

        const plan = await Plan.findOne({ planId: req.params.planId });
        if (!plan) {
            return res.status(404).json({ success: false, error: 'Plan not found' });
        }

        const currentVersion = plan.currentVersionId
            ? await PlanVersion.findOne({ versionId: plan.currentVersionId })
            : null;

        res.json({
            success: true,
            data: { plan, currentVersion }
        });
    } catch (error) {
        logger.error('Get plan failed', { error: error.message, planId: req.params.planId });
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get plan versions
router.get('/plans/:planId/versions', authenticate, async (req, res) => {
    try {
        const PlanVersion = require('../models/PlanVersion');
        const versions = await PlanVersion.findByPlan(req.params.planId);

        res.json({
            success: true,
            data: versions,
            count: versions.length
        });
    } catch (error) {
        logger.error('Get versions failed', { error: error.message, planId: req.params.planId });
        res.status(500).json({ success: false, error: error.message });
    }
});

// Update draft
router.put('/plans/:planId/versions/:versionId', authenticate, authorize(['PLANNER', 'MANAGER', 'ADMIN']), async (req, res) => {
    try {
        const { planSnapshot, notes } = req.body;

        const result = await planLifecycleService.updateDraft(
            req.params.planId,
            { planSnapshot, notes },
            req.user.userId
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Update draft failed', { error: error.message, planId: req.params.planId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// Simulate plan
router.post('/plans/:planId/versions/:versionId/simulate', authenticate, authorize(['PLANNER', 'MANAGER', 'ADMIN']), async (req, res) => {
    try {
        const result = await planLifecycleService.simulatePlanVersion(
            req.params.versionId,
            req.user.userId
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Simulate failed', { error: error.message, versionId: req.params.versionId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// Submit for approval
router.post('/plans/:planId/versions/:versionId/submit', authenticate, authorize(['PLANNER', 'MANAGER', 'ADMIN']), async (req, res) => {
    try {
        const result = await planLifecycleService.submitForApproval(
            req.params.versionId,
            req.user.userId,
            req.user.role
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Submit failed', { error: error.message, versionId: req.params.versionId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// Activate plan
router.post('/plans/:planId/versions/:versionId/activate', authenticate, authorize(['MANAGER', 'EXECUTIVE', 'ADMIN']), async (req, res) => {
    try {
        const { activeFrom } = req.body;

        const result = await planLifecycleService.activatePlanVersion(
            req.params.versionId,
            req.user.userId,
            activeFrom ? new Date(activeFrom) : undefined
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Activate failed', { error: error.message, versionId: req.params.versionId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// Complete plan
router.post('/plans/:planId/versions/:versionId/complete', authenticate, authorize(['EXECUTIVE', 'ADMIN']), async (req, res) => {
    try {
        const { summary } = req.body;

        const result = await planLifecycleService.completePlanVersion(
            req.params.versionId,
            summary,
            req.user.userId
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Complete failed', { error: error.message, versionId: req.params.versionId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// Archive plan
router.post('/plans/:planId/versions/:versionId/archive', authenticate, authorize(['ADMIN']), async (req, res) => {
    try {
        const result = await planLifecycleService.archivePlanVersion(
            req.params.versionId,
            req.user.userId
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Archive failed', { error: error.message, versionId: req.params.versionId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// Force transition (admin only)
router.post('/plans/:planId/versions/:versionId/force-transition', authenticate, authorize(['ADMIN']), async (req, res) => {
    try {
        const { targetState, reason } = req.body;

        if (!targetState || !reason) {
            return res.status(400).json({ success: false, error: 'targetState and reason required' });
        }

        const result = await planLifecycleService.forceTransition(
            req.params.versionId,
            targetState,
            req.user.userId,
            reason
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Force transition failed', { error: error.message, versionId: req.params.versionId });
        res.status(400).json({ success: false, error: error.message });
    }
});

// Get plan history
router.get('/plans/:planId/history', authenticate, async (req, res) => {
    try {
        const result = await planLifecycleService.getPlanHistory(req.params.planId);

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Get history failed', { error: error.message, planId: req.params.planId });
        res.status(500).json({ success: false, error: error.message });
    }
});

// Acquire lock
router.post('/plans/:planId/lock', authenticate, async (req, res) => {
    try {
        const { ttlSeconds, metadata } = req.body;

        const lock = await planLifecycleService.acquireLock(
            req.params.planId,
            req.user.userId,
            ttlSeconds || 300,
            metadata || {}
        );

        res.json({
            success: true,
            data: lock
        });
    } catch (error) {
        logger.error('Acquire lock failed', { error: error.message, planId: req.params.planId, user: req.user.userId });
        res.status(409).json({ success: false, error: error.message });
    }
});

// Release lock
router.delete('/plans/:planId/lock', authenticate, async (req, res) => {
    try {
        const result = await planLifecycleService.releaseLock(
            req.params.planId,
            req.user.userId
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        logger.error('Release lock failed', { error: error.message, planId: req.params.planId, user: req.user.userId });
        res.status(400).json({ success: false, error: error.message });
    }
});

module.exports = router;
