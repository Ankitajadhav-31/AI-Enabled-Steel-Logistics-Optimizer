const WhatIfScenario = require('../models/WhatIfScenario');
const optimizationService = require('../services/optimization.service');
const logger = require('../config/logger');

// @desc    Get all scenarios
// @route   GET /api/scenarios
// @access  Private
exports.getAllScenarios = async (req, res) => {
  try {
    const scenarios = await WhatIfScenario.find()
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: scenarios.length,
      data: scenarios
    });
  } catch (error) {
    logger.error('Error fetching scenarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching scenarios',
      error: error.message
    });
  }
};

// @desc    Get scenario by ID
// @route   GET /api/scenarios/:id
// @access  Private
exports.getScenarioById = async (req, res) => {
  try {
    const scenario = await WhatIfScenario.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email');

    if (!scenario) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found'
      });
    }

    res.json({
      success: true,
      data: scenario
    });
  } catch (error) {
    logger.error('Error fetching scenario:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching scenario',
      error: error.message
    });
  }
};

// @desc    Create new scenario
// @route   POST /api/scenarios
// @access  Private
exports.createScenario = async (req, res) => {
  try {
    const scenario = await WhatIfScenario.create({
      ...req.body,
      createdBy: req.user._id
    });

    res.status(201).json({
      success: true,
      data: scenario
    });
  } catch (error) {
    logger.error('Error creating scenario:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating scenario',
      error: error.message
    });
  }
};

// @desc    Update scenario
// @route   PUT /api/scenarios/:id
// @access  Private
exports.updateScenario = async (req, res) => {
  try {
    const scenario = await WhatIfScenario.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!scenario) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found'
      });
    }

    res.json({
      success: true,
      data: scenario
    });
  } catch (error) {
    logger.error('Error updating scenario:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating scenario',
      error: error.message
    });
  }
};

// @desc    Delete scenario
// @route   DELETE /api/scenarios/:id
// @access  Private
exports.deleteScenario = async (req, res) => {
  try {
    const scenario = await WhatIfScenario.findByIdAndDelete(req.params.id);

    if (!scenario) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found'
      });
    }

    res.json({
      success: true,
      message: 'Scenario deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting scenario:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting scenario',
      error: error.message
    });
  }
};

// @desc    Run scenario optimization
// @route   POST /api/scenarios/:id/run
// @access  Private
exports.runScenario = async (req, res) => {
  try {
    const scenario = await WhatIfScenario.findById(req.params.id);

    if (!scenario) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found'
      });
    }

    // Update status to running
    scenario.status = 'running';
    await scenario.save();

    try {
      // Run optimization with scenario parameters
      const result = await optimizationService.runOptimization(scenario.parameters);

      // Update scenario with results
      scenario.results = result;
      scenario.status = 'completed';
      scenario.lastRun = new Date();
      await scenario.save();

      res.json({
        success: true,
        data: scenario
      });
    } catch (optimizationError) {
      // Update scenario status to failed
      scenario.status = 'failed';
      scenario.error = optimizationError.message;
      await scenario.save();

      throw optimizationError;
    }
  } catch (error) {
    logger.error('Error running scenario:', error);
    res.status(500).json({
      success: false,
      message: 'Error running scenario',
      error: error.message
    });
  }
};

// @desc    Compare scenarios
// @route   POST /api/scenarios/compare
// @access  Private
exports.compareScenarios = async (req, res) => {
  try {
    const { scenarioIds } = req.body;

    if (!scenarioIds || scenarioIds.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'At least 2 scenarios are required for comparison'
      });
    }

    const scenarios = await WhatIfScenario.find({
      _id: { $in: scenarioIds },
      status: 'completed'
    });

    if (scenarios.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'At least 2 completed scenarios are required'
      });
    }

    // Compare results
    const comparison = {
      scenarios: scenarios.map(s => ({
        id: s._id,
        name: s.name,
        description: s.description,
        cost: s.results?.objectiveCost || 0,
        vessels: s.results?.summary?.vesselsUsed || 0,
        plantsServed: s.results?.summary?.plantsServed || 0
      })),
      baseline: scenarios[0]._id,
      differences: []
    };

    // Calculate differences from baseline
    const baseline = scenarios[0];
    for (let i = 1; i < scenarios.length; i++) {
      const scenario = scenarios[i];
      comparison.differences.push({
        scenarioId: scenario._id,
        scenarioName: scenario.name,
        costDifference: (scenario.results?.objectiveCost || 0) - (baseline.results?.objectiveCost || 0),
        costPercentage: ((scenario.results?.objectiveCost || 0) - (baseline.results?.objectiveCost || 0)) / (baseline.results?.objectiveCost || 1) * 100
      });
    }

    res.json({
      success: true,
      data: comparison
    });
  } catch (error) {
    logger.error('Error comparing scenarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error comparing scenarios',
      error: error.message
    });
  }
};

module.exports = exports;
