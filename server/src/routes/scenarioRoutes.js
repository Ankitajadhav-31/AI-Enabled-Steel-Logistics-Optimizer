const express = require('express');
const router = express.Router();
const scenarioController = require('../controllers/scenarioController');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Get all scenarios
router.get('/', scenarioController.getAllScenarios);

// Get single scenario
router.get('/:id', scenarioController.getScenarioById);

// Create scenario (planner and admin only)
router.post('/', authorize('central-logistics-planner', 'planner', 'admin'), scenarioController.createScenario);

// Update scenario (planner and admin only)
router.put('/:id', authorize('central-logistics-planner', 'planner', 'admin'), scenarioController.updateScenario);

// Delete scenario (planner and admin only)
router.delete('/:id', authorize('central-logistics-planner', 'planner', 'admin'), scenarioController.deleteScenario);

// Run scenario optimization (planner and admin only)
router.post('/:id/run', authorize('central-logistics-planner', 'planner', 'admin'), scenarioController.runScenario);

// Compare scenarios (planner and admin only)
router.post('/compare', authorize('central-logistics-planner', 'planner', 'admin'), scenarioController.compareScenarios);

module.exports = router;
