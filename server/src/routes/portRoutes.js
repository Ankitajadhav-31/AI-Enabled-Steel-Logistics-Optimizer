const express = require('express');
const router = express.Router();
const {
  getAllPorts,
  getPortById,
  createPort,
  updatePort,
  deletePort,
  updatePortStatus,
  getPortCongestion
} = require('../controllers/portController');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

router.route('/')
  .get(getAllPorts)
  .post(authorize('admin'), createPort);

router.route('/congestion')
  .get(getPortCongestion);

router.route('/:id')
  .get(getPortById)
  .put(authorize('admin'), updatePort)
  .delete(authorize('admin'), deletePort);

router.route('/:id/status')
  .put(updatePortStatus);

module.exports = router;
