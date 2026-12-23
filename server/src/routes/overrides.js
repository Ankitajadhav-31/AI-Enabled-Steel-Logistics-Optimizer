const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const ruleEngine = require('../services/ruleEngine');
const OverrideRequest = require('../models/OverrideRequest');

/**
 * @route   POST /api/overrides/request
 * @desc    Request override for rule violations
 * @access  Private (Planner)
 */
router.post(
    '/request',
    [
        requireAuth,
        body('planId').isMongoId().withMessage('Valid planId is required'),
        body('violations').isArray().withMessage('violations must be an array'),
        body('reason').notEmpty().withMessage('reason is required'),
        body('expectedCostImpactInr').optional().isNumeric()
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            const result = await ruleEngine.applyOverrides(
                req.body.planSnapshot || {},
                {
                    ...req.body,
                    requestedBy: req.user._id
                }
            );

            res.status(201).json(result);

        } catch (error) {
            console.error('Override request error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to create override request'
            });
        }
    }
);

/**
 * @route   GET /api/overrides/pending
 * @desc    Get all pending override requests
 * @access  Private (Approver)
 */
router.get('/pending', requireAuth, async (req, res) => {
    try {
        const requests = await OverrideRequest.getPendingRequests();

        res.json({
            success: true,
            count: requests.length,
            data: requests
        });

    } catch (error) {
        console.error('Get pending overrides error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to get pending requests'
        });
    }
});

/**
 * @route   GET /api/overrides/:id
 * @desc    Get override request details
 * @access  Private
 */
router.get(
    '/:id',
    [
        requireAuth,
        param('id').isMongoId()
    ],
    async (req, res) => {
        try {
            const override = await OverrideRequest.findById(req.params.id)
                .populate('requestedBy', 'name email role')
                .populate('approvedBy', 'name email role')
                .populate('deniedBy', 'name email role')
                .populate('planId');

            if (!override) {
                return res.status(404).json({
                    success: false,
                    message: 'Override request not found'
                });
            }

            res.json({
                success: true,
                data: override
            });

        } catch (error) {
            console.error('Get override error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to get override request'
            });
        }
    }
);

/**
 * @route   POST /api/overrides/:id/approve
 * @desc    Approve override request
 * @access  Private (Approver only)
 */
router.post(
    '/:id/approve',
    [
        requireAuth,
        param('id').isMongoId(),
        body('reason').notEmpty().withMessage('Approval reason is required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            // Check approver permission
            const approverRoles = ['logistics-approver', 'corporate-logistics-controller', 'admin', 'super-admin'];
            if (!approverRoles.includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Approver access required'
                });
            }

            const override = await OverrideRequest.findById(req.params.id);

            if (!override) {
                return res.status(404).json({
                    success: false,
                    message: 'Override request not found'
                });
            }

            if (override.status !== 'PENDING') {
                return res.status(400).json({
                    success: false,
                    message: `Cannot approve request with status: ${override.status}`
                });
            }

            // Check if expired
            if (override.expiresAt && override.expiresAt < new Date()) {
                override.status = 'EXPIRED';
                await override.save();
                return res.status(400).json({
                    success: false,
                    message: 'Override request has expired'
                });
            }

            await override.approve(req.user._id, req.body.reason);

            res.json({
                success: true,
                message: 'Override request approved successfully',
                data: override
            });

        } catch (error) {
            console.error('Approve override error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to approve override request'
            });
        }
    }
);

/**
 * @route   POST /api/overrides/:id/deny
 * @desc    Deny override request
 * @access  Private (Approver only)
 */
router.post(
    '/:id/deny',
    [
        requireAuth,
        param('id').isMongoId(),
        body('reason').notEmpty().withMessage('Denial reason is required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            // Check approver permission
            const approverRoles = ['logistics-approver', 'corporate-logistics-controller', 'admin', 'super-admin'];
            if (!approverRoles.includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Approver access required'
                });
            }

            const override = await OverrideRequest.findById(req.params.id);

            if (!override) {
                return res.status(404).json({
                    success: false,
                    message: 'Override request not found'
                });
            }

            if (override.status !== 'PENDING') {
                return res.status(400).json({
                    success: false,
                    message: `Cannot deny request with status: ${override.status}`
                });
            }

            await override.deny(req.user._id, req.body.reason);

            res.json({
                success: true,
                message: 'Override request denied successfully',
                data: override
            });

        } catch (error) {
            console.error('Deny override error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to deny override request'
            });
        }
    }
);

/**
 * @route   POST /api/overrides/:id/comment
 * @desc    Add comment to override request
 * @access  Private
 */
router.post(
    '/:id/comment',
    [
        requireAuth,
        param('id').isMongoId(),
        body('comment').notEmpty().withMessage('Comment is required')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            const override = await OverrideRequest.findById(req.params.id);

            if (!override) {
                return res.status(404).json({
                    success: false,
                    message: 'Override request not found'
                });
            }

            await override.addComment(req.user._id, req.body.comment);

            res.json({
                success: true,
                message: 'Comment added successfully',
                data: override
            });

        } catch (error) {
            console.error('Add comment error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to add comment'
            });
        }
    }
);

/**
 * @route   GET /api/overrides/plan/:planId
 * @desc    Get override requests for a plan
 * @access  Private
 */
router.get(
    '/plan/:planId',
    [
        requireAuth,
        param('planId').isMongoId()
    ],
    async (req, res) => {
        try {
            const overrides = await OverrideRequest.find({ planId: req.params.planId })
                .populate('requestedBy', 'name email')
                .populate('approvedBy', 'name email')
                .populate('deniedBy', 'name email')
                .sort({ createdAt: -1 });

            res.json({
                success: true,
                count: overrides.length,
                data: overrides
            });

        } catch (error) {
            console.error('Get plan overrides error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to get override requests'
            });
        }
    }
);

/**
 * @route   GET /api/overrides/my-requests
 * @desc    Get current user's override requests
 * @access  Private
 */
router.get('/my-requests', requireAuth, async (req, res) => {
    try {
        const overrides = await OverrideRequest.find({ requestedBy: req.user._id })
            .populate('planId')
            .populate('approvedBy', 'name email')
            .populate('deniedBy', 'name email')
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: overrides.length,
            data: overrides
        });

    } catch (error) {
        console.error('Get my requests error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to get your override requests'
        });
    }
});

module.exports = router;
