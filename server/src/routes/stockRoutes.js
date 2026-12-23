const express = require('express');
const router = express.Router();
const stockController = require('../controllers/stockController');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Get all stocks
router.get('/', stockController.getAllStocks);

// Get stock summary
router.get('/summary', stockController.getStockSummary);

// Get stock by plant
router.get('/plant/:plantId', stockController.getStockByPlant);

// Get stock trends
router.get('/trends/:plantId', stockController.getStockTrends);

// Create stock record (planner and admin only)
router.post('/', authorize('central-logistics-planner', 'planner', 'admin'), stockController.createStock);

// Update stock record (planner and admin only)
router.put('/:id', authorize('central-logistics-planner', 'planner', 'admin'), stockController.updateStock);

// Delete stock record (admin only)
router.delete('/:id', authorize('admin'), stockController.deleteStock);

module.exports = router;
