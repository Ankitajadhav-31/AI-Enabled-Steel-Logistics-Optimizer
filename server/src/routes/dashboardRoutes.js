const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Get dashboard overview
router.get('/overview', dashboardController.getDashboardOverview);

// Get vessel analytics
router.get('/vessel-analytics', dashboardController.getVesselAnalytics);

// Get stock analytics
router.get('/stock-analytics', dashboardController.getStockAnalytics);

// Get port analytics
router.get('/port-analytics', dashboardController.getPortAnalytics);

// Get recent activity
router.get('/recent-activity', dashboardController.getRecentActivity);

module.exports = router;
