/**
 * Cost Runs API Routes
 * Handles optimization run tracking and cost breakdown queries
 */

const express = require('express');
const router = express.Router();
const CostRun = require('../models/CostRun');
const { v4: uuidv4 } = require('uuid');

// Create a new cost run
router.post('/', async (req, res) => {
    try {
        const runData = {
            runId: req.body.runId || `RUN-${Date.now()}-${uuidv4().slice(0, 8)}`,
            runType: req.body.runType || 'MANUAL',
            runTimestamp: new Date(),
            optimizerVersion: req.body.optimizerVersion || '1.0.0',
            inputSnapshot: req.body.inputSnapshot,
            baseCostBreakdown: req.body.baseCostBreakdown,
            resultCostBreakdown: req.body.resultCostBreakdown,
            perVesselBreakdown: req.body.perVesselBreakdown || [],
            runDurationMs: req.body.runDurationMs || 0,
            runStatus: req.body.runStatus || 'SUCCESS',
            runnerUser: req.body.runnerUser || 'system',
            runnerRole: req.body.runnerRole || 'planner',
            runMetrics: req.body.runMetrics || {},
            tags: req.body.tags || [],
            linkedScenarioIds: req.body.linkedScenarioIds || [],
            provenance: req.body.provenance || {},
            notes: req.body.notes
        };

        const costRun = new CostRun(runData);
        await costRun.save();

        res.status(201).json({
            success: true,
            data: costRun
        });
    } catch (error) {
        console.error('Error creating cost run:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get all cost runs with filters
router.get('/', async (req, res) => {
    try {
        const {
            runType,
            runStatus,
            runnerUser,
            planId,
            vesselId,
            excludeArchived,
            startDate,
            endDate,
            limit = 50,
            skip = 0
        } = req.query;

        const query = {};

        if (runType) query.runType = runType;
        if (runStatus) query.runStatus = runStatus;
        if (runnerUser) query.runnerUser = runnerUser;
        if (planId) query['inputSnapshot.planId'] = planId;
        if (vesselId) query['perVesselBreakdown.vesselId'] = vesselId;
        if (excludeArchived === 'true') query.archived = false;

        if (startDate || endDate) {
            query.runTimestamp = {};
            if (startDate) query.runTimestamp.$gte = new Date(startDate);
            if (endDate) query.runTimestamp.$lte = new Date(endDate);
        }

        const costRuns = await CostRun.find(query)
            .sort({ runTimestamp: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(skip));

        const total = await CostRun.countDocuments(query);

        res.json({
            success: true,
            data: costRuns,
            pagination: {
                total,
                limit: parseInt(limit),
                skip: parseInt(skip),
                hasMore: total > parseInt(skip) + parseInt(limit)
            }
        });
    } catch (error) {
        console.error('Error fetching cost runs:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get cost run by ID
router.get('/:runId', async (req, res) => {
    try {
        const costRun = await CostRun.findOne({ runId: req.params.runId });

        if (!costRun) {
            return res.status(404).json({
                success: false,
                error: 'Cost run not found'
            });
        }

        res.json({
            success: true,
            data: costRun
        });
    } catch (error) {
        console.error('Error fetching cost run:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get cost runs by plan ID
router.get('/plan/:planId', async (req, res) => {
    try {
        const { excludeArchived } = req.query;
        const costRuns = await CostRun.findByPlanId(
            req.params.planId,
            { excludeArchived: excludeArchived === 'true' }
        );

        res.json({
            success: true,
            data: costRuns
        });
    } catch (error) {
        console.error('Error fetching cost runs by plan:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get cost runs by vessel ID
router.get('/vessel/:vesselId', async (req, res) => {
    try {
        const { excludeArchived } = req.query;
        const costRuns = await CostRun.findByVessel(
            req.params.vesselId,
            { excludeArchived: excludeArchived === 'true' }
        );

        res.json({
            success: true,
            data: costRuns
        });
    } catch (error) {
        console.error('Error fetching cost runs by vessel:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get run statistics
router.get('/stats/summary', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const dateRange = {};
        if (startDate) dateRange.start = startDate;
        if (endDate) dateRange.end = endDate;

        const stats = await CostRun.getRunStats(dateRange);

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Error fetching run stats:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Archive a cost run
router.patch('/:runId/archive', async (req, res) => {
    try {
        const costRun = await CostRun.findOne({ runId: req.params.runId });

        if (!costRun) {
            return res.status(404).json({
                success: false,
                error: 'Cost run not found'
            });
        }

        costRun.archived = true;
        costRun.archivedAt = new Date();
        costRun.archivedLocation = req.body.archivedLocation || 's3://archive/cost-runs';
        await costRun.save();

        res.json({
            success: true,
            data: costRun
        });
    } catch (error) {
        console.error('Error archiving cost run:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Update cost run status
router.patch('/:runId/status', async (req, res) => {
    try {
        const { runStatus, errorMessage } = req.body;

        const costRun = await CostRun.findOne({ runId: req.params.runId });

        if (!costRun) {
            return res.status(404).json({
                success: false,
                error: 'Cost run not found'
            });
        }

        costRun.runStatus = runStatus;
        if (errorMessage) costRun.errorMessage = errorMessage;
        await costRun.save();

        res.json({
            success: true,
            data: costRun
        });
    } catch (error) {
        console.error('Error updating cost run status:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
