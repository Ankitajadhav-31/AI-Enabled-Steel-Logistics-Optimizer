const Report = require('../models/Report');
const Vessel = require('../models/Vessel');
const Port = require('../models/Port');
const Plant = require('../models/Plant');
const Stock = require('../models/Stock');
const logger = require('../config/logger');

// @desc    Get all reports
// @route   GET /api/reports
// @access  Private
exports.getAllReports = async (req, res) => {
  try {
    const { type, status, startDate, endDate } = req.query;
    
    const filter = {};
    if (type) filter.type = type;
    if (status) filter.status = status;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const reports = await Report.find(filter)
      .populate('generatedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: reports.length,
      data: reports
    });
  } catch (error) {
    logger.error('Error fetching reports:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reports',
      error: error.message
    });
  }
};

// @desc    Get report by ID
// @route   GET /api/reports/:id
// @access  Private
exports.getReportById = async (req, res) => {
  try {
    const report = await Report.findById(req.params.id)
      .populate('generatedBy', 'name email');

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    logger.error('Error fetching report:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching report',
      error: error.message
    });
  }
};

// @desc    Generate vessel performance report
// @route   POST /api/reports/vessel-performance
// @access  Private
exports.generateVesselPerformanceReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.body;

    const vessels = await Vessel.find({
      createdAt: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    });

    const data = {
      totalVessels: vessels.length,
      byStatus: {},
      byCargoType: {},
      avgCargoQuantity: 0,
      totalCargo: 0
    };

    vessels.forEach(vessel => {
      // Count by status
      data.byStatus[vessel.status] = (data.byStatus[vessel.status] || 0) + 1;
      
      // Count by cargo type
      data.byCargoType[vessel.cargoType] = (data.byCargoType[vessel.cargoType] || 0) + 1;
      
      // Sum cargo
      data.totalCargo += vessel.cargoQuantity || 0;
    });

    data.avgCargoQuantity = data.totalCargo / vessels.length || 0;

    const report = await Report.create({
      type: 'vessel-performance',
      title: `Vessel Performance Report (${startDate} to ${endDate})`,
      data,
      generatedBy: req.user._id,
      status: 'completed'
    });

    res.status(201).json({
      success: true,
      data: report
    });
  } catch (error) {
    logger.error('Error generating vessel performance report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating report',
      error: error.message
    });
  }
};

// @desc    Generate stock analysis report
// @route   POST /api/reports/stock-analysis
// @access  Private
exports.generateStockAnalysisReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.body;

    const plants = await Plant.find({ isActive: true });
    const stocks = await Stock.find({
      date: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    });

    const data = {
      plants: [],
      totalReceived: { coal: 0, limestone: 0 },
      totalConsumed: { coal: 0, limestone: 0 },
      avgDaysOfStock: { coal: 0, limestone: 0 }
    };

    plants.forEach(plant => {
      const plantStocks = stocks.filter(s => s.plant.toString() === plant._id.toString());
      
      const coalReceived = plantStocks
        .filter(s => s.material === 'coal')
        .reduce((sum, s) => sum + (s.received || 0), 0);
      
      const coalConsumed = plantStocks
        .filter(s => s.material === 'coal')
        .reduce((sum, s) => sum + (s.consumed || 0), 0);
      
      const limestoneReceived = plantStocks
        .filter(s => s.material === 'limestone')
        .reduce((sum, s) => sum + (s.received || 0), 0);
      
      const limestoneConsumed = plantStocks
        .filter(s => s.material === 'limestone')
        .reduce((sum, s) => sum + (s.consumed || 0), 0);

      data.plants.push({
        name: plant.name,
        code: plant.code,
        coal: {
          received: coalReceived,
          consumed: coalConsumed,
          current: plant.currentStock.coal.quantity,
          daysOfStock: plant.calculateDaysOfStock('coal')
        },
        limestone: {
          received: limestoneReceived,
          consumed: limestoneConsumed,
          current: plant.currentStock.limestone.quantity,
          daysOfStock: plant.calculateDaysOfStock('limestone')
        }
      });

      data.totalReceived.coal += coalReceived;
      data.totalReceived.limestone += limestoneReceived;
      data.totalConsumed.coal += coalConsumed;
      data.totalConsumed.limestone += limestoneConsumed;
    });

    const report = await Report.create({
      type: 'stock-analysis',
      title: `Stock Analysis Report (${startDate} to ${endDate})`,
      data,
      generatedBy: req.user._id,
      status: 'completed'
    });

    res.status(201).json({
      success: true,
      data: report
    });
  } catch (error) {
    logger.error('Error generating stock analysis report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating report',
      error: error.message
    });
  }
};

// @desc    Generate port congestion report
// @route   POST /api/reports/port-congestion
// @access  Private
exports.generatePortCongestionReport = async (req, res) => {
  try {
    const ports = await Port.find({ isActive: true });

    const data = {
      ports: ports.map(port => ({
        name: port.name,
        code: port.code,
        congestion: port.currentStatus.congestion,
        vesselsAtPort: port.currentStatus.vesselsAtPort,
        avgWaitTime: port.currentStatus.avgWaitTime,
        occupancy: port.currentStatus.occupancy,
        status: port.currentStatus.congestion > 70 ? 'critical' : 
                port.currentStatus.congestion > 50 ? 'high' : 'normal'
      })),
      avgCongestion: ports.reduce((sum, p) => sum + p.currentStatus.congestion, 0) / ports.length,
      totalVesselsAtPorts: ports.reduce((sum, p) => sum + p.currentStatus.vesselsAtPort, 0)
    };

    const report = await Report.create({
      type: 'port-congestion',
      title: `Port Congestion Report - ${new Date().toLocaleDateString()}`,
      data,
      generatedBy: req.user._id,
      status: 'completed'
    });

    res.status(201).json({
      success: true,
      data: report
    });
  } catch (error) {
    logger.error('Error generating port congestion report:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating report',
      error: error.message
    });
  }
};

// @desc    Delete report
// @route   DELETE /api/reports/:id
// @access  Private/Admin
exports.deleteReport = async (req, res) => {
  try {
    const report = await Report.findByIdAndDelete(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    res.json({
      success: true,
      message: 'Report deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting report:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting report',
      error: error.message
    });
  }
};

module.exports = exports;
