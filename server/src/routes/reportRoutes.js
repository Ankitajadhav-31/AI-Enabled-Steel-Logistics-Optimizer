const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Get all reports
router.get('/', reportController.getAllReports);

// Get single report
router.get('/:id', reportController.getReportById);

// Generate reports (planner and admin only)
router.post(
  '/vessel-performance',
  authorize('central-logistics-planner', 'planner', 'admin'),
  reportController.generateVesselPerformanceReport
);

router.post(
  '/stock-analysis',
  authorize('central-logistics-planner', 'planner', 'admin'),
  reportController.generateStockAnalysisReport
);

router.post(
  '/port-congestion',
  authorize('central-logistics-planner', 'planner', 'admin'),
  reportController.generatePortCongestionReport
);

// Delete report (admin only)
router.delete('/:id', authorize('admin'), reportController.deleteReport);

module.exports = router;
