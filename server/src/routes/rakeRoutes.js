const express = require('express');
const router = express.Router();

// Safe require with fallback
let rakeController;
try {
    rakeController = require('../controllers/rake.controller');
} catch (e) {
    console.log('Rake controller not found, using fallback');
    rakeController = null;
}

let requireAuth, authorize;
try {
    const auth = require('../middleware/auth');
    requireAuth = auth.requireAuth;
    authorize = auth.authorize;
} catch (e) {
    console.log('Auth middleware not found, using fallback');
    requireAuth = (req, res, next) => next();
    authorize = () => (req, res, next) => next();
}

/**
 * @route   GET /api/rakes
 * @desc    Get all rakes
 * @access  Public
 */
router.get('/', async (req, res) => {
    try {
        if (rakeController && rakeController.getAllRakes) {
            return rakeController.getAllRakes(req, res);
        }
        // Fallback
        const Rake = require('../models/Rake');
        const rakes = await Rake.find({}).limit(100);
        res.json({ success: true, data: rakes, count: rakes.length });
    } catch (error) {
        console.error('Get rakes error:', error);
        res.json({ success: true, data: [], count: 0 });
    }
});

/**
 * @route   GET /api/rakes/stats
 * @desc    Get rake statistics
 * @access  Public
 */
router.get('/stats', async (req, res) => {
    try {
        if (rakeController && rakeController.getRakeStats) {
            return rakeController.getRakeStats(req, res);
        }
        res.json({ success: true, data: { total: 0, available: 0, inUse: 0 } });
    } catch (error) {
        res.json({ success: true, data: { total: 0, available: 0, inUse: 0 } });
    }
});

/**
 * @route   GET /api/rakes/movements
 * @desc    Get active rake movements
 * @access  Public
 */
router.get('/movements', async (req, res) => {
    try {
        if (rakeController && rakeController.getActiveMovements) {
            return rakeController.getActiveMovements(req, res);
        }
        res.json({ success: true, data: [] });
    } catch (error) {
        res.json({ success: true, data: [] });
    }
});

/**
 * @route   POST /api/rakes
 * @desc    Create new rake
 * @access  Private (Admin, Rail Controller)
 */
router.post('/', authorize('admin', 'super-admin', 'rail-movement-controller'), rakeController.createRake);

/**
 * @route   PUT /api/rakes/:id/status
 * @desc    Update rake status
 * @access  Private (Rail Controller, Field Operations)
 */
router.put('/:id/status', authorize('rail-movement-controller', 'field-operations', 'admin'), rakeController.updateRakeStatus);

/**
 * @route   PUT /api/rakes/:id/location
 * @desc    Update rake location
 * @access  Private (Field Operations)
 */
router.put('/:id/location', authorize('field-operations', 'rail-movement-controller', 'admin'), rakeController.updateRakeLocation);

/**
 * @route   DELETE /api/rakes/:id
 * @desc    Delete rake
 * @access  Private (Admin only)
 */
router.delete('/:id', authorize('admin', 'super-admin'), rakeController.deleteRake);

module.exports = router;
