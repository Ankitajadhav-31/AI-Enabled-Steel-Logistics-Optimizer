const express = require('express');
const router = express.Router();
const {
  getAllVessels,
  getVesselById,
  createVessel,
  updateVessel,
  deleteVessel,
  getVesselTracking,
  updateVesselLocation
} = require('../controllers/vesselController');
const { protect } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

router.route('/')
  .get(getAllVessels)
  .post(createVessel);

router.route('/tracking')
  .get(getVesselTracking);

router.route('/:id')
  .get(getVesselById)
  .put(updateVessel)
  .delete(deleteVessel);

router.route('/:id/location')
  .put(updateVesselLocation);

module.exports = router;
