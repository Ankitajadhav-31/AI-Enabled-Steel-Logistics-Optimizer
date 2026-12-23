const express = require('express');
const router = express.Router();
const {
  getAllAlerts,
  getAlertById,
  createAlert,
  updateAlert,
  deleteAlert,
  markAsRead,
  resolveAlert,
  getAlertStats
} = require('../controllers/alertController');
const { protect } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Stats route must come before /:id to avoid conflicts
router.get('/stats', getAlertStats);

router.route('/')
  .get(getAllAlerts)
  .post(createAlert);

router.route('/:id')
  .get(getAlertById)
  .put(updateAlert)
  .delete(deleteAlert);

router.put('/:id/read', markAsRead);
router.put('/:id/resolve', resolveAlert);

module.exports = router;
