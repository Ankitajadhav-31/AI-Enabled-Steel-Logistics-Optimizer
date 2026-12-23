const express = require('express');
const router = express.Router();
const operationsController = require('../controllers/operations.controller');
const { requireAuth, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(requireAuth);

/**
 * @route   GET /api/operations/stats
 * @desc    Get operational statistics
 * @access  Private
 */
router.get('/stats', operationsController.getOperationalStats);

/**
 * @route   GET /api/operations/activities
 * @desc    Get recent activities
 * @access  Private
 */
router.get('/activities', operationsController.getRecentActivities);

/**
 * @route   GET /api/operations/pending
 * @desc    Get pending updates
 * @access  Private
 */
router.get('/pending', operationsController.getPendingUpdates);

/**
 * @route   GET /api/operations/exceptions
 * @desc    Get exceptions
 * @access  Private
 */
router.get('/exceptions', operationsController.getExceptions);

/**
 * @route   POST /api/operations/update
 * @desc    Submit status update
 * @access  Private (Field Operations, Rail Controller, Port Operations)
 */
router.post('/update', authorize('field-operations', 'rail-movement-controller', 'port-operations-manager', 'admin'), operationsController.submitStatusUpdate);

/**
 * @route   POST /api/operations/exception
 * @desc    Report exception
 * @access  Private (Field Operations, Rail Controller, Port Operations)
 */
router.post('/exception', authorize('field-operations', 'rail-movement-controller', 'port-operations-manager', 'admin'), operationsController.reportException);

/**
 * @route   PUT /api/operations/exceptions/:id/resolve
 * @desc    Resolve exception
 * @access  Private (Field Operations, Admin)
 */
router.put('/exceptions/:id/resolve', authorize('field-operations', 'admin', 'super-admin'), operationsController.resolveException);

module.exports = router;
