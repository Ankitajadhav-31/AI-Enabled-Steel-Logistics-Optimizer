const Plant = require('../models/Plant');
const logger = require('../config/logger');

// @desc    Get all plants
// @route   GET /api/plants
// @access  Private
exports.getAllPlants = async (req, res) => {
  try {
    const plants = await Plant.find({ isActive: true })
      .populate('railConnections.port', 'name code')
      .sort({ name: 1 });

    res.json(plants);
  } catch (error) {
    logger.error('Error fetching plants:', error);
    res.status(500).json({ message: 'Error fetching plants', error: error.message });
  }
};

// @desc    Get plant by ID
// @route   GET /api/plants/:id
// @access  Private
exports.getPlantById = async (req, res) => {
  try {
    const plant = await Plant.findById(req.params.id)
      .populate('railConnections.port');

    if (!plant) {
      return res.status(404).json({ message: 'Plant not found' });
    }

    res.json(plant);
  } catch (error) {
    logger.error('Error fetching plant:', error);
    res.status(500).json({ message: 'Error fetching plant', error: error.message });
  }
};

// @desc    Create new plant
// @route   POST /api/plants
// @access  Private (Admin only)
exports.createPlant = async (req, res) => {
  try {
    const plant = await Plant.create(req.body);
    
    logger.info(`Plant created: ${plant.code} by user ${req.user.id}`);
    
    res.status(201).json(plant);
  } catch (error) {
    logger.error('Error creating plant:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Plant code already exists' });
    }
    
    res.status(500).json({ message: 'Error creating plant', error: error.message });
  }
};

// @desc    Update plant
// @route   PUT /api/plants/:id
// @access  Private (Admin only)
exports.updatePlant = async (req, res) => {
  try {
    const plant = await Plant.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!plant) {
      return res.status(404).json({ message: 'Plant not found' });
    }

    logger.info(`Plant updated: ${plant.code} by user ${req.user.id}`);
    
    res.json(plant);
  } catch (error) {
    logger.error('Error updating plant:', error);
    res.status(500).json({ message: 'Error updating plant', error: error.message });
  }
};

// @desc    Delete plant
// @route   DELETE /api/plants/:id
// @access  Private (Admin only)
exports.deletePlant = async (req, res) => {
  try {
    const plant = await Plant.findByIdAndDelete(req.params.id);

    if (!plant) {
      return res.status(404).json({ message: 'Plant not found' });
    }

    logger.info(`Plant deleted: ${plant.code} by user ${req.user.id}`);
    
    res.json({ message: 'Plant deleted successfully' });
  } catch (error) {
    logger.error('Error deleting plant:', error);
    res.status(500).json({ message: 'Error deleting plant', error: error.message });
  }
};

// @desc    Get plant stock levels
// @route   GET /api/plants/stocks
// @access  Private
exports.getPlantStocks = async (req, res) => {
  try {
    const plants = await Plant.find({ isActive: true })
      .select('name code currentStock consumption thresholds status');

    // Calculate days of stock for each plant
    const plantsWithDays = plants.map(plant => {
      const coalDays = plant.calculateDaysOfStock('coal');
      const limestoneDays = plant.calculateDaysOfStock('limestone');
      
      return {
        ...plant.toObject(),
        currentStock: {
          coal: {
            ...plant.currentStock.coal.toObject(),
            daysOfStock: coalDays
          },
          limestone: {
            ...plant.currentStock.limestone.toObject(),
            daysOfStock: limestoneDays
          }
        }
      };
    });

    res.json(plantsWithDays);
  } catch (error) {
    logger.error('Error fetching plant stocks:', error);
    res.status(500).json({ message: 'Error fetching plant stocks', error: error.message });
  }
};

// @desc    Update plant stock
// @route   PUT /api/plants/:id/stock
// @access  Private
exports.updatePlantStock = async (req, res) => {
  try {
    const { material, quantity } = req.body;

    if (!['coal', 'limestone'].includes(material)) {
      return res.status(400).json({ message: 'Invalid material type' });
    }

    const plant = await Plant.findById(req.params.id);

    if (!plant) {
      return res.status(404).json({ message: 'Plant not found' });
    }

    await plant.updateStock(material, quantity);
    
    // Check if stock is critical and create alert if needed
    if (plant.isStockCritical(material)) {
      logger.warn(`Critical stock level at ${plant.name} for ${material}`);
      // TODO: Create alert in Alert collection
    }

    logger.info(`Stock updated for ${plant.code}: ${material} = ${quantity} MT`);
    
    res.json(plant);
  } catch (error) {
    logger.error('Error updating plant stock:', error);
    res.status(500).json({ message: 'Error updating plant stock', error: error.message });
  }
};
