/**
 * Sensitivity Analysis API Routes
 * 
 * Provides endpoints for creating, running, and exporting scenario sets
 */

const express = require('express');
const router = express.Router();
const sensitivityService = require('../services/sensitivityService');
const ScenarioSet = require('../models/ScenarioSet');
const Scenario = require('../models/Scenario');
const { protect, authorize } = require('../middleware/auth');
const logger = require('../config/logger');
const path = require('path');
const fs = require('fs');

// All routes require authentication
router.use(protect);

/**
 * @route   POST /api/sensitivity/sets
 * @desc    Create a new scenario set from parameter sweeps
 * @access  Private (Planner, Admin)
 */
router.post('/sets', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const {
            setId,
            name,
            description,
            basePlanSnapshot,
            baseCostBreakdown,
            paramSweeps,
            maxScenarios,
            basePlanId
        } = req.body;

        if (!paramSweeps || !Array.isArray(paramSweeps) || paramSweeps.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'paramSweeps array is required'
            });
        }

        // Load base plan from seed if not provided
        let planSnapshot = basePlanSnapshot;
        let costBreakdown = baseCostBreakdown;

        if (!planSnapshot) {
            const seedPath = path.join(__dirname, '..', 'seed-data', 'basePlanSnapshot.json');
            if (fs.existsSync(seedPath)) {
                planSnapshot = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            }
        }

        if (!costBreakdown) {
            const seedPath = path.join(__dirname, '..', 'seed-data', 'baseCostBreakdown.json');
            if (fs.existsSync(seedPath)) {
                costBreakdown = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            }
        }

        const result = await sensitivityService.generateScenariosFromSweep({
            setId,
            name,
            description,
            basePlanSnapshot: planSnapshot,
            baseCostBreakdown: costBreakdown,
            paramSweeps,
            maxScenarios: maxScenarios || 200,
            createdBy: req.user?.email || 'system'
        });

        logger.info(`Created scenario set ${result.set.setId} with ${result.scenarios.length} scenarios`);

        res.json({
            success: true,
            setId: result.set.setId,
            name: result.set.name,
            scenarioCount: result.scenarios.length,
            scenarios: result.scenarios.map(s => ({
                scenarioId: s.scenarioId,
                name: s.name,
                params: s.params
            }))
        });
    } catch (err) {
        logger.error('Error creating scenario set:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/sensitivity/sets/:setId/run
 * @desc    Start execution of a scenario set with two-phase support
 * @access  Private (Planner, Admin)
 */
router.post('/sets/:setId/run', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const { setId } = req.params;
        const {
            concurrency = 4,
            fastMode = true,
            topKForFullRun = 10,
            useRealOptimizer = true,
            baseCostBreakdown
        } = req.body;

        logger.info(`Starting sensitivity run for ${setId}: fastMode=${fastMode}, topK=${topKForFullRun}, realOptimizer=${useRealOptimizer}`);

        // Start async execution
        sensitivityService.runScenarioSet(setId, {
            concurrency,
            fastMode,
            topKForFullRun,
            useRealOptimizer,
            baseCostBreakdown
        }).catch(err => {
            logger.error(`Background run failed for ${setId}:`, err);
        });

        res.json({
            success: true,
            message: 'Scenario set execution started',
            setId,
            options: {
                concurrency,
                fastMode,
                topKForFullRun,
                useRealOptimizer
            }
        });
    } catch (err) {
        logger.error('Error starting scenario set run:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/sets/:setId/status
 * @desc    Get execution status of a scenario set
 * @access  Private
 */
router.get('/sets/:setId/status', async (req, res) => {
    try {
        const status = await sensitivityService.getScenarioSetStatus(req.params.setId);

        if (!status) {
            return res.status(404).json({ success: false, error: 'Scenario set not found' });
        }

        res.json({ success: true, data: status });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/sets/:setId/results
 * @desc    Get all scenario results for a set
 * @access  Private
 */
router.get('/sets/:setId/results', async (req, res) => {
    try {
        const summary = await sensitivityService.summarizeScenarioSet(req.params.setId);

        res.json({
            success: true,
            data: {
                scenarios: summary.scenarios.map(s => ({
                    scenarioId: s.scenarioId,
                    name: s.name,
                    params: s.params,
                    status: s.status,
                    totalCostInr: s.costBreakdown?.totalCostInr,
                    deltaVsBase: s.deltaVsBase,
                    runTimeMs: s.runTimeMs,
                    isPinned: s.isPinned
                })),
                topDrivers: summary.topDrivers,
                summary: summary.summary
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/sets/list
 * @desc    List all scenario sets
 * @access  Private
 */
router.get('/sets/list', async (req, res) => {
    try {
        const sets = await ScenarioSet.find()
            .sort({ createdAt: -1 })
            .limit(50)
            .select('setId name status progress createdAt completedAt')
            .exec();

        res.json({ success: true, sets });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/sets/:setId
 * @desc    Get scenario set details
 * @access  Private
 */
router.get('/sets/:setId', async (req, res) => {
    try {
        const set = await ScenarioSet.findOne({ setId: req.params.setId }).exec();

        if (!set) {
            return res.status(404).json({ success: false, error: 'Scenario set not found' });
        }

        res.json({ success: true, data: set });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/sets/:setId/scenarios
 * @desc    Get all scenarios in a set
 * @access  Private
 */
router.get('/sets/:setId/scenarios', async (req, res) => {
    try {
        const scenarios = await Scenario.find({ setId: req.params.setId })
            .sort({ deltaVsBase: 1 })
            .exec();

        res.json({ success: true, scenarios });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/scenarios/:scenarioId
 * @desc    Get single scenario details with cost breakdown
 * @access  Private
 */
router.get('/scenarios/:scenarioId', async (req, res) => {
    try {
        const scenario = await Scenario.findOne({ scenarioId: req.params.scenarioId }).exec();

        if (!scenario) {
            return res.status(404).json({ success: false, error: 'Scenario not found' });
        }

        res.json({ success: true, scenario });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   PATCH /api/sensitivity/scenarios/:scenarioId/pin
 * @desc    Pin/unpin a scenario
 * @access  Private
 */
router.patch('/scenarios/:scenarioId/pin', async (req, res) => {
    try {
        const scenario = await Scenario.findOne({ scenarioId: req.params.scenarioId }).exec();

        if (!scenario) {
            return res.status(404).json({ success: false, error: 'Scenario not found' });
        }

        scenario.isPinned = !scenario.isPinned;
        await scenario.save();

        res.json({ success: true, isPinned: scenario.isPinned });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/sets/:setId/export/csv
 * @desc    Export scenario set results as CSV
 * @access  Private
 */
router.get('/sets/:setId/export/csv', async (req, res) => {
    try {
        const result = await sensitivityService.exportScenarioSetCSV(req.params.setId);

        if (result.ok && result.path) {
            res.download(result.path, `sensitivity_${req.params.setId}.csv`);
        } else {
            res.status(500).json({ success: false, error: 'Failed to generate CSV' });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/seed/scenarios
 * @desc    Get sample scenario results from seed data (for UI development)
 * @access  Private
 */
router.get('/seed/scenarios', async (req, res) => {
    try {
        const seedPath = path.join(__dirname, '..', 'seed-data', 'sampleScenarioResults.json');

        if (fs.existsSync(seedPath)) {
            const data = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            res.json({ success: true, scenarios: data });
        } else {
            res.status(404).json({ success: false, error: 'Seed data not found' });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/seed/template
 * @desc    Get sample sweep template from seed data
 * @access  Private
 */
router.get('/seed/template', async (req, res) => {
    try {
        const seedPath = path.join(__dirname, '..', 'seed-data', 'sweepTemplate_eta_rakes.json');

        if (fs.existsSync(seedPath)) {
            const data = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            res.json({ success: true, template: data });
        } else {
            res.status(404).json({ success: false, error: 'Seed template not found' });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/sensitivity/scenarios/:scenarioId/cache
 * @desc    Get cached scenario result
 * @access  Private
 */
router.get('/scenarios/:scenarioId/cache', async (req, res) => {
    try {
        const cached = await sensitivityService.getCachedScenarioResult(req.params.scenarioId);

        if (cached) {
            res.json({ success: true, cached: true, data: cached });
        } else {
            res.json({ success: true, cached: false, data: null });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   DELETE /api/sensitivity/scenarios/:scenarioId/cache
 * @desc    Clear cached scenario result
 * @access  Private
 */
router.delete('/scenarios/:scenarioId/cache', async (req, res) => {
    try {
        await sensitivityService.clearScenarioCache(req.params.scenarioId);
        res.json({ success: true, message: 'Cache cleared' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
