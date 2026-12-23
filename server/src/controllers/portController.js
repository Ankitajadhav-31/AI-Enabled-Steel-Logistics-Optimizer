const Port = require('../models/Port');
const logger = require('../config/logger');

// @desc    Get all ports
// @route   GET /api/ports
// @access  Private
exports.getAllPorts = async (req, res) => {
  try {
    const ports = await Port.find({ isActive: true })
      .populate('distanceToPlants.plant', 'name code')
      .sort({ name: 1 });

    res.json(ports);
  } catch (error) {
    logger.error('Error fetching ports:', error);
    res.status(500).json({ message: 'Error fetching ports', error: error.message });
  }
};

// @desc    Get port by ID
// @route   GET /api/ports/:id
// @access  Private
exports.getPortById = async (req, res) => {
  try {
    const port = await Port.findById(req.params.id)
      .populate('distanceToPlants.plant');

    if (!port) {
      return res.status(404).json({ message: 'Port not found' });
    }

    res.json(port);
  } catch (error) {
    logger.error('Error fetching port:', error);
    res.status(500).json({ message: 'Error fetching port', error: error.message });
  }
};

// @desc    Create new port
// @route   POST /api/ports
// @access  Private (Admin only)
exports.createPort = async (req, res) => {
  try {
    const port = await Port.create(req.body);
    
    logger.info(`Port created: ${port.code} by user ${req.user.id}`);
    
    res.status(201).json(port);
  } catch (error) {
    logger.error('Error creating port:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Port code already exists' });
    }
    
    res.status(500).json({ message: 'Error creating port', error: error.message });
  }
};

// @desc    Update port
// @route   PUT /api/ports/:id
// @access  Private (Admin only)
exports.updatePort = async (req, res) => {
  try {
    const port = await Port.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!port) {
      return res.status(404).json({ message: 'Port not found' });
    }

    logger.info(`Port updated: ${port.code} by user ${req.user.id}`);
    
    res.json(port);
  } catch (error) {
    logger.error('Error updating port:', error);
    res.status(500).json({ message: 'Error updating port', error: error.message });
  }
};

// @desc    Delete port
// @route   DELETE /api/ports/:id
// @access  Private (Admin only)
exports.deletePort = async (req, res) => {
  try {
    const port = await Port.findByIdAndDelete(req.params.id);

    if (!port) {
      return res.status(404).json({ message: 'Port not found' });
    }

    logger.info(`Port deleted: ${port.code} by user ${req.user.id}`);
    
    res.json({ message: 'Port deleted successfully' });
  } catch (error) {
    logger.error('Error deleting port:', error);
    res.status(500).json({ message: 'Error deleting port', error: error.message });
  }
};

// @desc    Update port status
// @route   PUT /api/ports/:id/status
// @access  Private
exports.updatePortStatus = async (req, res) => {
  try {
    const port = await Port.findById(req.params.id);

    if (!port) {
      return res.status(404).json({ message: 'Port not found' });
    }

    await port.updateStatus(req.body);
    
    res.json(port);
  } catch (error) {
    logger.error('Error updating port status:', error);
    res.status(500).json({ message: 'Error updating port status', error: error.message });
  }
};

// @desc    Get port congestion data
// @route   GET /api/ports/congestion
// @access  Private
exports.getPortCongestion = async (req, res) => {
  try {
    const ports = await Port.find({ isActive: true })
      .select('name code currentStatus.congestion currentStatus.vesselsAtPort currentStatus.avgWaitTime')
      .sort({ 'currentStatus.congestion': -1 });

    res.json(ports);
  } catch (error) {
    logger.error('Error fetching port congestion:', error);
    res.status(500).json({ message: 'Error fetching port congestion', error: error.message });
  }
};
