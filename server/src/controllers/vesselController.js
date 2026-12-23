const Vessel = require('../models/Vessel');
const logger = require('../config/logger');

// @desc    Get all vessels
// @route   GET /api/vessels
// @access  Private
exports.getAllVessels = async (req, res) => {
  try {
    const vessels = await Vessel.find()
      .populate('portAssignments.port', 'name code')
      .populate('plantAllocations.plant', 'name code')
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 });

    res.json(vessels);
  } catch (error) {
    logger.error('Error fetching vessels:', error);
    res.status(500).json({ message: 'Error fetching vessels', error: error.message });
  }
};

// @desc    Get vessel by ID
// @route   GET /api/vessels/:id
// @access  Private
exports.getVesselById = async (req, res) => {
  try {
    const vessel = await Vessel.findById(req.params.id)
      .populate('portAssignments.port')
      .populate('plantAllocations.plant')
      .populate('createdBy', 'firstName lastName email');

    if (!vessel) {
      return res.status(404).json({ message: 'Vessel not found' });
    }

    res.json(vessel);
  } catch (error) {
    logger.error('Error fetching vessel:', error);
    res.status(500).json({ message: 'Error fetching vessel', error: error.message });
  }
};

// @desc    Create new vessel
// @route   POST /api/vessels
// @access  Private
exports.createVessel = async (req, res) => {
  try {
    const vesselData = {
      ...req.body,
      createdBy: req.user.id
    };

    const vessel = await Vessel.create(vesselData);

    logger.info(`Vessel created: ${vessel.vesselCode} by user ${req.user.id}`);

    res.status(201).json(vessel);
  } catch (error) {
    logger.error('Error creating vessel:', error);

    if (error.code === 11000) {
      return res.status(400).json({ message: 'Vessel code already exists' });
    }

    res.status(500).json({ message: 'Error creating vessel', error: error.message });
  }
};

// @desc    Update vessel
// @route   PUT /api/vessels/:id
// @access  Private
exports.updateVessel = async (req, res) => {
  try {
    const vessel = await Vessel.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!vessel) {
      return res.status(404).json({ message: 'Vessel not found' });
    }

    logger.info(`Vessel updated: ${vessel.vesselCode} by user ${req.user.id}`);

    res.json(vessel);
  } catch (error) {
    logger.error('Error updating vessel:', error);
    res.status(500).json({ message: 'Error updating vessel', error: error.message });
  }
};

// @desc    Delete vessel
// @route   DELETE /api/vessels/:id
// @access  Private
exports.deleteVessel = async (req, res) => {
  try {
    const vessel = await Vessel.findByIdAndDelete(req.params.id);

    if (!vessel) {
      return res.status(404).json({ message: 'Vessel not found' });
    }

    logger.info(`Vessel deleted: ${vessel.vesselCode} by user ${req.user.id}`);

    res.json({ message: 'Vessel deleted successfully' });
  } catch (error) {
    logger.error('Error deleting vessel:', error);
    res.status(500).json({ message: 'Error deleting vessel', error: error.message });
  }
};

// @desc    Get vessel tracking data
// @route   GET /api/vessels/tracking
// @access  Private
exports.getVesselTracking = async (req, res) => {
  try {
    const vessels = await Vessel.find({
      status: { $in: ['in-transit', 'arrived', 'discharging'] }
    })
      .select('vesselName vesselCode status currentLocation eta ata cargo')
      .sort({ eta: 1 });

    res.json(vessels);
  } catch (error) {
    logger.error('Error fetching vessel tracking:', error);
    res.status(500).json({ message: 'Error fetching vessel tracking', error: error.message });
  }
};

// @desc    Update vessel location
// @route   PUT /api/vessels/:id/location
// @access  Private
exports.updateVesselLocation = async (req, res) => {
  try {
    const { latitude, longitude } = req.body;

    const vessel = await Vessel.findByIdAndUpdate(
      req.params.id,
      {
        currentLocation: {
          latitude,
          longitude,
          lastUpdated: new Date()
        }
      },
      { new: true }
    );

    if (!vessel) {
      return res.status(404).json({ message: 'Vessel not found' });
    }

    res.json(vessel);
  } catch (error) {
    logger.error('Error updating vessel location:', error);
    res.status(500).json({ message: 'Error updating vessel location', error: error.message });
  }
};
