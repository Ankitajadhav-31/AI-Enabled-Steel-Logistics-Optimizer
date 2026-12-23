const express = require('express');
const router = express.Router();
const rakeRequestController = require('../controllers/rakeRequest.controller');
const { requireAuth, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(requireAuth);

/**
 * @route   GET /api/rake-requests
 * @desc    Get all rake requests
 * @access  Private
 */
router.get('/', rakeRequestController.getAllRequests);

/**
 * @route   GET /api/rake-requests/pending
 * @desc    Get pending rake requests
 * @access  Private
 */
router.get('/pending', rakeRequestController.getPendingRequests);

/**
 * @route   POST /api/rake-requests
 * @desc    Create rake request
 * @access  Private (Planner, Plant Planner)
 */
router.post('/', authorize('central-logistics-planner', 'plant-material-planner', 'admin'), rakeRequestController.createRequest);

/**
 * @route   POST /api/rake-requests/:id/approve
 * @desc    Approve rake request
 * @access  Private (Rail Controller, Admin)
 */
router.post('/:id/approve', authorize('rail-movement-controller', 'admin', 'super-admin'), rakeRequestController.approveRequest);

/**
 * @route   POST /api/rake-requests/:id/reject
 * @desc    Reject rake request
 * @access  Private (Rail Controller, Admin)
 */
router.post('/:id/reject', authorize('rail-movement-controller', 'admin', 'super-admin'), rakeRequestController.rejectRequest);

/**
 * @route   DELETE /api/rake-requests/:id
 * @desc    Delete rake request
 * @access  Private (Admin only)
 */
router.delete('/:id', authorize('admin', 'super-admin'), rakeRequestController.deleteRequest);

module.exports = router;
