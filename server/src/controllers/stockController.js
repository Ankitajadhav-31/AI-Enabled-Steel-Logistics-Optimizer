const Stock = require('../models/Stock');
const Plant = require('../models/Plant');
const logger = require('../config/logger');

// @desc    Get all stock records
// @route   GET /api/stocks
// @access  Private
exports.getAllStocks = async (req, res) => {
  try {
    const { plant, material, startDate, endDate } = req.query;
    
    const filter = {};
    if (plant) filter.plant = plant;
    if (material) filter.material = material;
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    const stocks = await Stock.find(filter)
      .populate('plant', 'name code')
      .sort({ date: -1 });

    res.json({
      success: true,
      count: stocks.length,
      data: stocks
    });
  } catch (error) {
    logger.error('Error fetching stocks:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching stocks',
      error: error.message
    });
  }
};

// @desc    Get stock by plant
// @route   GET /api/stocks/plant/:plantId
// @access  Private
exports.getStockByPlant = async (req, res) => {
  try {
    const stocks = await Stock.find({ plant: req.params.plantId })
      .sort({ date: -1 })
      .limit(30); // Last 30 days

    res.json({
      success: true,
      data: stocks
    });
  } catch (error) {
    logger.error('Error fetching plant stocks:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching plant stocks',
      error: error.message
    });
  }
};

// @desc    Create stock record
// @route   POST /api/stocks
// @access  Private
exports.createStock = async (req, res) => {
  try {
    const stock = await Stock.create({
      ...req.body,
      recordedBy: req.user._id
    });

    // Update plant current stock
    const plant = await Plant.findById(stock.plant);
    if (plant) {
      await plant.updateStock(stock.material, stock.quantity);
    }

    res.status(201).json({
      success: true,
      data: stock
    });
  } catch (error) {
    logger.error('Error creating stock:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating stock',
      error: error.message
    });
  }
};

// @desc    Update stock record
// @route   PUT /api/stocks/:id
// @access  Private
exports.updateStock = async (req, res) => {
  try {
    const stock = await Stock.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!stock) {
      return res.status(404).json({
        success: false,
        message: 'Stock record not found'
      });
    }

    res.json({
      success: true,
      data: stock
    });
  } catch (error) {
    logger.error('Error updating stock:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating stock',
      error: error.message
    });
  }
};

// @desc    Delete stock record
// @route   DELETE /api/stocks/:id
// @access  Private/Admin
exports.deleteStock = async (req, res) => {
  try {
    const stock = await Stock.findByIdAndDelete(req.params.id);

    if (!stock) {
      return res.status(404).json({
        success: false,
        message: 'Stock record not found'
      });
    }

    res.json({
      success: true,
      message: 'Stock record deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting stock:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting stock',
      error: error.message
    });
  }
};

// @desc    Get stock summary
// @route   GET /api/stocks/summary
// @access  Private
exports.getStockSummary = async (req, res) => {
  try {
    const plants = await Plant.find({ isActive: true })
      .select('name code currentStock consumption thresholds');

    const summary = plants.map(plant => {
      const coalDays = plant.calculateDaysOfStock('coal');
      const limestoneDays = plant.calculateDaysOfStock('limestone');
      
      return {
        plant: {
          id: plant._id,
          name: plant.name,
          code: plant.code
        },
        coal: {
          quantity: plant.currentStock.coal.quantity,
          daysOfStock: coalDays,
          status: coalDays < 7 ? 'critical' : coalDays < 15 ? 'low' : 'normal'
        },
        limestone: {
          quantity: plant.currentStock.limestone.quantity,
          daysOfStock: limestoneDays,
          status: limestoneDays < 7 ? 'critical' : limestoneDays < 15 ? 'low' : 'normal'
        }
      };
    });

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    logger.error('Error fetching stock summary:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching stock summary',
      error: error.message
    });
  }
};

// @desc    Get stock trends
// @route   GET /api/stocks/trends/:plantId
// @access  Private
exports.getStockTrends = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const stocks = await Stock.find({
      plant: req.params.plantId,
      date: { $gte: startDate }
    }).sort({ date: 1 });

    // Group by material
    const trends = {
      coal: [],
      limestone: []
    };

    stocks.forEach(stock => {
      if (stock.material === 'coal') {
        trends.coal.push({
          date: stock.date,
          quantity: stock.quantity,
          received: stock.received,
          consumed: stock.consumed
        });
      } else if (stock.material === 'limestone') {
        trends.limestone.push({
          date: stock.date,
          quantity: stock.quantity,
          received: stock.received,
          consumed: stock.consumed
        });
      }
    });

    res.json({
      success: true,
      data: trends
    });
  } catch (error) {
    logger.error('Error fetching stock trends:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching stock trends',
      error: error.message
    });
  }
};

module.exports = exports;
