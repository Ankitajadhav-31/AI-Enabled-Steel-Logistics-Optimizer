const express = require('express');
const router = express.Router();
const {
  getAllPlants,
  getPlantById,
  createPlant,
  updatePlant,
  deletePlant,
  getPlantStocks,
  updatePlantStock
} = require('../controllers/plantController');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

router.route('/')
  .get(getAllPlants)
  .post(authorize('admin'), createPlant);

router.route('/stocks')
  .get(getPlantStocks);

router.route('/:id')
  .get(getPlantById)
  .put(authorize('admin', 'plant', 'planner', 'manager', 'plant-manager', 'plant_manager', 'user'), updatePlant)
  .delete(authorize('admin'), deletePlant);

router.route('/:id/stock')
  .put(updatePlantStock);

module.exports = router;
