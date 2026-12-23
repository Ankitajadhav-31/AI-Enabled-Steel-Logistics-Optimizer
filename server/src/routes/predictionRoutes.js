/**
 * ML Prediction Routes
 * Endpoints for vessel delay, demurrage, and cost predictions
 */

const express = require('express');
const router = express.Router();
const predictionService = require('../services/prediction.service');
const Vessel = require('../models/Vessel');
const Port = require('../models/Port');
const { protect } = require('../middleware/auth');
const logger = require('../config/logger');

// All routes require authentication
router.use(protect);

/**
 * @route   GET /api/predictions/health
 * @desc    Check ML API health
 * @access  Private
 */
router.get('/health', async (req, res) => {
  try {
    const health = await predictionService.checkHealth();
    res.json({
      success: true,
      mlApi: health
    });
  } catch (error) {
    logger.error('Health check error:', error);
    res.status(500).json({
      success: false,
      message: 'Health check failed',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/predictions/delay/:vesselId
 * @desc    Predict vessel delay
 * @access  Private
 */
router.post('/delay/:vesselId', async (req, res) => {
  try {
    const vessel = await Vessel.findById(req.params.vesselId);
    if (!vessel) {
      return res.status(404).json({
        success: false,
        message: 'Vessel not found'
      });
    }

    // Get discharge port
    const portCode = req.body.portCode || vessel.dischargePort;
    const port = await Port.findOne({ code: portCode });
    if (!port) {
      return res.status(404).json({
        success: false,
        message: 'Port not found'
      });
    }

    // Prepare data and get prediction
    const vesselData = predictionService.prepareVesselData(vessel, port);
    const prediction = await predictionService.predictDelay(vesselData);

    res.json({
      success: true,
      vessel: {
        id: vessel._id,
        name: vessel.name,
        vesselId: vessel.vesselId
      },
      port: {
        code: port.code,
        name: port.name
      },
      prediction
    });
  } catch (error) {
    logger.error('Delay prediction error:', error);
    res.status(500).json({
      success: false,
      message: 'Prediction failed',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/predictions/demurrage/:vesselId
 * @desc    Predict demurrage risk
 * @access  Private
 */
router.post('/demurrage/:vesselId', async (req, res) => {
  try {
    const vessel = await Vessel.findById(req.params.vesselId);
    if (!vessel) {
      return res.status(404).json({
        success: false,
        message: 'Vessel not found'
      });
    }

    const portCode = req.body.portCode || vessel.dischargePort;
    const port = await Port.findOne({ code: portCode });
    if (!port) {
      return res.status(404).json({
        success: false,
        message: 'Port not found'
      });
    }

    const vesselData = predictionService.prepareVesselData(vessel, port);
    const prediction = await predictionService.predictDemurrageRisk(vesselData);

    res.json({
      success: true,
      vessel: {
        id: vessel._id,
        name: vessel.name,
        vesselId: vessel.vesselId
      },
      port: {
        code: port.code,
        name: port.name
      },
      prediction
    });
  } catch (error) {
    logger.error('Demurrage prediction error:', error);
    res.status(500).json({
      success: false,
      message: 'Prediction failed',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/predictions/cost/:vesselId
 * @desc    Predict logistics cost
 * @access  Private
 */
router.post('/cost/:vesselId', async (req, res) => {
  try {
    const vessel = await Vessel.findById(req.params.vesselId);
    if (!vessel) {
      return res.status(404).json({
        success: false,
        message: 'Vessel not found'
      });
    }

    const portCode = req.body.portCode || vessel.dischargePort;
    const port = await Port.findOne({ code: portCode });
    if (!port) {
      return res.status(404).json({
        success: false,
        message: 'Port not found'
      });
    }

    const vesselData = predictionService.prepareVesselData(vessel, port);
    const prediction = await predictionService.predictCost(vesselData);

    res.json({
      success: true,
      vessel: {
        id: vessel._id,
        name: vessel.name,
        vesselId: vessel.vesselId
      },
      port: {
        code: port.code,
        name: port.name
      },
      prediction
    });
  } catch (error) {
    logger.error('Cost prediction error:', error);
    res.status(500).json({
      success: false,
      message: 'Prediction failed',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/predictions/all/:vesselId
 * @desc    Get all predictions for a vessel
 * @access  Private
 */
router.post('/all/:vesselId', async (req, res) => {
  try {
    logger.info(`Fetching vessel ${req.params.vesselId} for predictions`);

    const vessel = await Vessel.findById(req.params.vesselId)
      .populate('portAssignments.port');

    if (!vessel) {
      logger.warn(`Vessel not found: ${req.params.vesselId}`);
      return res.status(404).json({
        success: false,
        message: 'Vessel not found'
      });
    }

    logger.info(`Vessel found: ${vessel.vesselName}, portAssignments: ${vessel.portAssignments?.length || 0}`);

    // Get port from portAssignments or from request body
    let port;
    if (req.body.portCode) {
      logger.info(`Port identifier from request: ${req.body.portCode}`);

      // Check if it's an ObjectId (24 hex characters) or a port code
      if (req.body.portCode.match(/^[0-9a-fA-F]{24}$/)) {
        // It's an ObjectId
        logger.info(`Looking up port by ID: ${req.body.portCode}`);
        port = await Port.findById(req.body.portCode);
      } else {
        // It's a port code
        logger.info(`Looking up port by code: ${req.body.portCode}`);
        port = await Port.findOne({ code: req.body.portCode });
      }
    } else if (vessel.portAssignments && vessel.portAssignments.length > 0) {
      // Get first port assignment
      const portId = vessel.portAssignments[0].port._id || vessel.portAssignments[0].port;
      logger.info(`Using port from portAssignments: ${portId}`);
      port = await Port.findById(portId);
    }

    if (!port) {
      logger.warn(`Port not found for vessel ${vessel.vesselName}`);
      return res.status(404).json({
        success: false,
        message: 'Port not found. Please assign a port to the vessel.'
      });
    }

    logger.info(`Port found: ${port.name} (${port.code})`);
    logger.info(`Preparing vessel data for ML prediction...`);

    const vesselData = predictionService.prepareVesselData(vessel, port);
    logger.info(`Calling ML API for predictions...`);

    const predictions = await predictionService.predictAll(vesselData);
    logger.info(`Predictions received successfully`);

    res.json({
      success: true,
      vessel: {
        id: vessel._id,
        name: vessel.vesselName || vessel.name,
        vesselCode: vessel.vesselCode || vessel.vesselId
      },
      port: {
        code: port.code,
        name: port.name
      },
      predictions
    });
  } catch (error) {
    logger.error('All predictions error:', error);
    logger.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Prediction failed',
      error: error.message
    });
  }
});

module.exports = router;
