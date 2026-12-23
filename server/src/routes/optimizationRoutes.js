const express = require('express');
const router = express.Router();
const optimizationService = require('../services/optimization.service');
const { protect, authorize } = require('../middleware/auth');
const logger = require('../config/logger');

// All routes require authentication
router.use(protect);

/**
 * @route   POST /api/optimization/run
 * @desc    Run optimization for vessel-port-plant allocation
 * @access  Private (Planner, Admin)
 */
router.post('/run', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
  try {
    const options = req.body;

    logger.info('Optimization requested by user:', req.user.email);
    logger.info('Options:', JSON.stringify(options));

    const solution = await optimizationService.runOptimization(options);

    res.json({
      success: true,
      data: solution
    });
  } catch (error) {
    logger.error('Optimization error:', error);
    logger.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Optimization failed',
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * @route   POST /api/optimization/what-if
 * @desc    Run what-if analysis with multiple scenarios
 * @access  Private (Planner, Admin)
 */
router.post('/what-if', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
  try {
    const { scenarios } = req.body;

    if (!scenarios || !Array.isArray(scenarios)) {
      return res.status(400).json({
        success: false,
        message: 'Scenarios array is required'
      });
    }

    logger.info(`What-if analysis requested with ${scenarios.length} scenarios`);

    const results = await optimizationService.runWhatIfAnalysis(scenarios);

    res.json({
      success: true,
      data: results
    });
  } catch (error) {
    logger.error('What-if analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'What-if analysis failed',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/optimization/run-with-ai
 * @desc    Run AI-enhanced optimization with ML-predicted demurrage
 * @access  Private (Planner, Admin)
 */
router.post('/run-with-ai', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
  try {
    const options = req.body;

    logger.info('AI-enhanced optimization requested by user:', req.user.email);

    const solution = await optimizationService.runAIOptimization(options);

    res.json({
      success: true,
      data: solution
    });
  } catch (error) {
    logger.error('AI optimization error:', error);
    res.status(500).json({
      success: false,
      message: 'AI-enhanced optimization failed',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/optimization/status
 * @desc    Check if optimization microservice is available
 * @access  Private
 */
router.get('/status', async (req, res) => {
  try {
    const health = await optimizationService.checkServiceHealth();

    res.json({
      success: health.status === 'healthy',
      data: health
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to check optimization service status',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/optimization/save
 * @desc    Save and implement optimization plan
 * @access  Private (Planner, Admin)
 */
router.post('/save', async (req, res) => {
  try {
    const { optimizationResult, implementedAt, status } = req.body;

    if (!optimizationResult) {
      return res.status(400).json({
        success: false,
        message: 'Optimization result is required'
      });
    }

    // Save to OptimizationResult model
    const OptimizationResult = require('../models/OptimizationResult');

    const savedResult = await OptimizationResult.create({
      runId: `OPT-${Date.now()}`,
      runDate: implementedAt || new Date(),
      status: 'completed',
      results: {
        totalCost: optimizationResult.objectiveCost || 0,
        breakdown: {
          oceanFreight: 0,
          portCharges: optimizationResult.flows?.reduce((sum, f) => sum + (f.costs?.portCharges || 0), 0) || 0,
          railFreight: optimizationResult.flows?.reduce((sum, f) => sum + (f.costs?.railFreight || 0), 0) || 0,
          demurrage: 0
        },
        vesselAllocations: optimizationResult.flows || []
      },
      metadata: {
        implementedBy: req.user.id,
        implementedAt: implementedAt || new Date(),
        totalFlows: optimizationResult.flows?.length || 0
      }
    });

    logger.info(`Optimization plan saved and implemented by user ${req.user.id}`);

    res.json({
      success: true,
      message: 'Optimization plan saved successfully',
      data: savedResult
    });
  } catch (error) {
    logger.error('Error saving optimization plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save optimization plan',
      error: error.message
    });
  }
});

module.exports = router;
