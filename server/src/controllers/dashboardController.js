const Vessel = require('../models/Vessel');
const Port = require('../models/Port');
const Plant = require('../models/Plant');
const Alert = require('../models/Alert');
const Stock = require('../models/Stock');
const logger = require('../config/logger');

// @desc    Get dashboard overview
// @route   GET /api/dashboard/overview
// @access  Private
exports.getDashboardOverview = async (req, res) => {
  try {
    // Get counts
    const [
      totalVessels,
      activeVessels,
      totalPorts,
      totalPlants,
      activeAlerts,
      criticalAlerts
    ] = await Promise.all([
      Vessel.countDocuments(),
      Vessel.countDocuments({ status: { $in: ['sailing', 'berthed', 'discharging'] } }),
      Port.countDocuments({ isActive: true }),
      Plant.countDocuments({ isActive: true }),
      Alert.countDocuments({ status: 'active' }),
      Alert.countDocuments({ status: 'active', severity: 'critical' })
    ]);

    // Get vessels by status
    const vesselsByStatus = await Vessel.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get alerts by severity
    const alertsBySeverity = await Alert.aggregate([
      {
        $match: { status: 'active' }
      },
      {
        $group: {
          _id: '$severity',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get plants with critical stock
    const plants = await Plant.find({ isActive: true });
    const criticalStockPlants = plants.filter(plant => 
      plant.isStockCritical('coal') || plant.isStockCritical('limestone')
    ).length;

    // Get port congestion
    const ports = await Port.find({ isActive: true });
    const avgCongestion = ports.reduce((sum, port) => sum + port.currentStatus.congestion, 0) / ports.length;

    res.json({
      success: true,
      data: {
        summary: {
          totalVessels,
          activeVessels,
          totalPorts,
          totalPlants,
          activeAlerts,
          criticalAlerts,
          criticalStockPlants,
          avgPortCongestion: Math.round(avgCongestion)
        },
        vesselsByStatus: vesselsByStatus.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        alertsBySeverity: alertsBySeverity.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    logger.error('Error fetching dashboard overview:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard overview',
      error: error.message
    });
  }
};

// @desc    Get vessel analytics
// @route   GET /api/dashboard/vessel-analytics
// @access  Private
exports.getVesselAnalytics = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Vessels by cargo type
    const vesselsByCargoType = await Vessel.aggregate([
      {
        $group: {
          _id: '$cargoType',
          count: { $sum: 1 },
          totalCargo: { $sum: '$cargoQuantity' }
        }
      }
    ]);

    // Vessels by status over time
    const vessels = await Vessel.find({
      createdAt: { $gte: startDate }
    }).sort({ createdAt: 1 });

    // Average cargo quantity
    const avgCargoQuantity = vessels.reduce((sum, v) => sum + (v.cargoQuantity || 0), 0) / vessels.length || 0;

    // Vessels arriving soon (next 7 days)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const arrivingSoon = await Vessel.countDocuments({
      eta: { $gte: new Date(), $lte: nextWeek },
      status: 'sailing'
    });

    res.json({
      success: true,
      data: {
        byCargoType: vesselsByCargoType,
        avgCargoQuantity: Math.round(avgCargoQuantity),
        arrivingSoon,
        totalVessels: vessels.length
      }
    });
  } catch (error) {
    logger.error('Error fetching vessel analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching vessel analytics',
      error: error.message
    });
  }
};

// @desc    Get stock analytics
// @route   GET /api/dashboard/stock-analytics
// @access  Private
exports.getStockAnalytics = async (req, res) => {
  try {
    const plants = await Plant.find({ isActive: true });

    const stockData = plants.map(plant => {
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
          status: coalDays < 7 ? 'critical' : coalDays < 15 ? 'low' : 'normal',
          consumption: plant.consumption.coal.daily
        },
        limestone: {
          quantity: plant.currentStock.limestone.quantity,
          daysOfStock: limestoneDays,
          status: limestoneDays < 7 ? 'critical' : limestoneDays < 15 ? 'low' : 'normal',
          consumption: plant.consumption.limestone.daily
        }
      };
    });

    // Calculate totals
    const totals = {
      coal: {
        quantity: stockData.reduce((sum, p) => sum + p.coal.quantity, 0),
        avgDays: stockData.reduce((sum, p) => sum + p.coal.daysOfStock, 0) / stockData.length,
        critical: stockData.filter(p => p.coal.status === 'critical').length
      },
      limestone: {
        quantity: stockData.reduce((sum, p) => sum + p.limestone.quantity, 0),
        avgDays: stockData.reduce((sum, p) => sum + p.limestone.daysOfStock, 0) / stockData.length,
        critical: stockData.filter(p => p.limestone.status === 'critical').length
      }
    };

    res.json({
      success: true,
      data: {
        plants: stockData,
        totals
      }
    });
  } catch (error) {
    logger.error('Error fetching stock analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching stock analytics',
      error: error.message
    });
  }
};

// @desc    Get port analytics
// @route   GET /api/dashboard/port-analytics
// @access  Private
exports.getPortAnalytics = async (req, res) => {
  try {
    const ports = await Port.find({ isActive: true });

    const portData = ports.map(port => ({
      port: {
        id: port._id,
        name: port.name,
        code: port.code
      },
      congestion: port.currentStatus.congestion,
      vesselsAtPort: port.currentStatus.vesselsAtPort,
      avgWaitTime: port.currentStatus.avgWaitTime,
      occupancy: port.currentStatus.occupancy,
      capacity: {
        coal: port.capacity.coal,
        limestone: port.capacity.limestone
      },
      status: port.currentStatus.congestion > 70 ? 'critical' : 
              port.currentStatus.congestion > 50 ? 'high' : 'normal'
    }));

    // Calculate averages
    const avgCongestion = portData.reduce((sum, p) => sum + p.congestion, 0) / portData.length;
    const avgWaitTime = portData.reduce((sum, p) => sum + p.avgWaitTime, 0) / portData.length;
    const totalVesselsAtPorts = portData.reduce((sum, p) => sum + p.vesselsAtPort, 0);

    res.json({
      success: true,
      data: {
        ports: portData,
        summary: {
          avgCongestion: Math.round(avgCongestion),
          avgWaitTime: Math.round(avgWaitTime),
          totalVesselsAtPorts,
          criticalPorts: portData.filter(p => p.status === 'critical').length
        }
      }
    });
  } catch (error) {
    logger.error('Error fetching port analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching port analytics',
      error: error.message
    });
  }
};

// @desc    Get recent activity
// @route   GET /api/dashboard/recent-activity
// @access  Private
exports.getRecentActivity = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    // Get recent alerts
    const recentAlerts = await Alert.find()
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('relatedVessel', 'name vesselId')
      .populate('relatedPort', 'name code')
      .populate('relatedPlant', 'name code');

    // Get recent vessel updates
    const recentVessels = await Vessel.find()
      .sort({ updatedAt: -1 })
      .limit(parseInt(limit))
      .select('name vesselId status eta ata updatedAt');

    res.json({
      success: true,
      data: {
        alerts: recentAlerts,
        vessels: recentVessels
      }
    });
  } catch (error) {
    logger.error('Error fetching recent activity:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching recent activity',
      error: error.message
    });
  }
};

module.exports = exports;
