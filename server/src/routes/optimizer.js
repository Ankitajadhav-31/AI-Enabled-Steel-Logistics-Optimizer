/**
 * Optimizer API Routes
 */

const express = require('express');
const router = express.Router();
const { optimizePlan } = require('../services/optimizer/optimizerOrchestrator');
const { suggestAlternatives } = require('../services/optimizer/optimizerAdapter');
const { protect: authenticate, authorize } = require('../middleware/auth.middleware');
const CostRun = require('../models/CostRun');
const PlanVersion = require('../models/PlanVersion');
const logger = require('../utils/logger');

/**
 * POST /api/optimizer/plan/optimize
 * Run optimization on a plan
 */
router.post('/plan/optimize', authenticate, authorize('PLANNER', 'MANAGER', 'ADMIN'), async (req, res) => {
    try {
        const { planVersionId, planSnapshot, mode, topK, constraints } = req.body;

        let snapshot = planSnapshot;

        // If planVersionId provided, fetch the plan
        if (planVersionId && !planSnapshot) {
            const version = await PlanVersion.findOne({ versionId: planVersionId });
            if (!version) {
                return res.status(404).json({
                    success: false,
                    error: 'Plan version not found'
                });
            }
            snapshot = version.planSnapshot;
        }

        if (!snapshot) {
            return res.status(400).json({
                success: false,
                error: 'Either planVersionId or planSnapshot required'
            });
        }

        // Run optimization
        const result = await optimizePlan(snapshot, {
            mode: mode || 'fast',
            topK: topK || 10,
            constraints: constraints || {},
            userId: req.user._id,
            userRole: req.user.role
        });

        res.json({
            success: true,
            data: result
        });

    } catch (error) {
        logger.error('Optimization failed', { error: error.message, user: req.user._id });
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/optimizer/runs/:runId
 * Get optimizer run details
 */
router.get('/runs/:runId', authenticate, async (req, res) => {
    try {
        const run = await CostRun.findOne({ runId: req.params.runId });

        if (!run) {
            return res.status(404).json({
                success: false,
                error: 'Run not found'
            });
        }

        res.json({
            success: true,
            data: run
        });

    } catch (error) {
        logger.error('Failed to fetch run', { error: error.message, runId: req.params.runId });
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/optimizer/runs
 * List optimizer runs
 */
router.get('/runs', authenticate, async (req, res) => {
    try {
        const { limit = 50, status, runType } = req.query;

        const query = {};
        if (status) query.runStatus = status;
        if (runType) query.runType = runType;

        const runs = await CostRun.find(query)
            .sort({ runTimestamp: -1 })
            .limit(parseInt(limit));

        res.json({
            success: true,
            data: runs,
            count: runs.length
        });

    } catch (error) {
        logger.error('Failed to list runs', { error: error.message });
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/optimizer/suggest
 * Get quick suggestions without full optimization
 */
router.post('/suggest', authenticate, authorize('PLANNER', 'MANAGER', 'ADMIN'), async (req, res) => {
    try {
        const { planSnapshot } = req.body;

        if (!planSnapshot) {
            return res.status(400).json({
                success: false,
                error: 'planSnapshot required'
            });
        }

        const suggestions = await suggestAlternatives(planSnapshot);

        res.json({
            success: true,
            data: suggestions
        });

    } catch (error) {
        logger.error('Failed to generate suggestions', { error: error.message });
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
