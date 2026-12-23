const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const ruleEngine = require('../services/ruleEngine');
const BusinessRule = require('../models/BusinessRule');
const PortCallRule = require('../models/PortCallRule');
const SequenceRule = require('../models/SequenceRule');

/**
 * @route   POST /api/rules/validate-plan
 * @desc    Validate a plan against all rules
 * @access  Public (or Private based on requirements)
 */
router.post(
    '/validate-plan',
    [
        body('vesselType').optional().isString(),
        body('lane').optional().isString(),
        body('portSequence').isArray().withMessage('portSequence must be an array'),
        body('vesselId').optional().isString()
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

            const validation = await ruleEngine.validatePlan(req.body);

            res.json({
                success: true,
                ...validation
            });

        } catch (error) {
            console.error('Plan validation error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to validate plan'
            });
        }
    }
);

/**
 * @route   GET /api/rules/business
 * @desc    Get all business rules
 * @access  Private (Admin)
 */
router.get('/business', requireAuth, async (req, res) => {
    try {
        const rules = await BusinessRule.find({ isActive: true })
            .sort({ scope: 1, effectiveFrom: -1 });

        res.json({
            success: true,
            count: rules.length,
            data: rules
        });

    } catch (error) {
        console.error('Get business rules error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to get business rules'
        });
    }
});

/**
 * @route   POST /api/rules/business
 * @desc    Create business rule
 * @access  Private (Admin only)
 */
router.post(
    '/business',
    [
        requireAuth,
        body('code').notEmpty().withMessage('code is required'),
        body('description').notEmpty().withMessage('description is required'),
        body('value').notEmpty().withMessage('value is required'),
        body('enforcement').isIn(['HARD', 'SOFT']).withMessage('enforcement must be HARD or SOFT'),
        body('scope').notEmpty().withMessage('scope is required'),
        body('effectiveFrom').isISO8601().withMessage('effectiveFrom must be valid date')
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

            // Check admin permission
            if (!['admin', 'super-admin'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Admin access required'
                });
            }

            const rule = new BusinessRule({
                ...req.body,
                createdBy: req.user._id
            });

            await rule.save();

            res.status(201).json({
                success: true,
                message: 'Business rule created successfully',
                data: rule
            });

        } catch (error) {
            console.error('Create business rule error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to create business rule'
            });
        }
    }
);

/**
 * @route   PUT /api/rules/business/:id
 * @desc    Update business rule
 * @access  Private (Admin only)
 */
router.put(
    '/business/:id',
    [
        requireAuth,
        param('id').isMongoId()
    ],
    async (req, res) => {
        try {
            // Check admin permission
            if (!['admin', 'super-admin'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Admin access required'
                });
            }

            const rule = await BusinessRule.findByIdAndUpdate(
                req.params.id,
                {
                    ...req.body,
                    updatedBy: req.user._id
                },
                { new: true, runValidators: true }
            );

            if (!rule) {
                return res.status(404).json({
                    success: false,
                    message: 'Business rule not found'
                });
            }

            res.json({
                success: true,
                message: 'Business rule updated successfully',
                data: rule
            });

        } catch (error) {
            console.error('Update business rule error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to update business rule'
            });
        }
    }
);

/**
 * @route   GET /api/rules/port-call
 * @desc    Get all port call rules
 * @access  Private
 */
router.get('/port-call', requireAuth, async (req, res) => {
    try {
        const rules = await PortCallRule.find({ isActive: true })
            .sort({ priority: -1, effectiveFrom: -1 });

        res.json({
            success: true,
            count: rules.length,
            data: rules
        });

    } catch (error) {
        console.error('Get port call rules error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to get port call rules'
        });
    }
});

/**
 * @route   POST /api/rules/port-call
 * @desc    Create port call rule
 * @access  Private (Admin only)
 */
router.post(
    '/port-call',
    [
        requireAuth,
        body('ruleId').notEmpty(),
        body('name').notEmpty(),
        body('maxPortCalls').isInt({ min: 1 }),
        body('enforcement').isIn(['HARD', 'SOFT']),
        body('effectiveFrom').isISO8601()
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

            // Check admin permission
            if (!['admin', 'super-admin'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Admin access required'
                });
            }

            const rule = new PortCallRule({
                ...req.body,
                createdBy: req.user._id
            });

            await rule.save();

            res.status(201).json({
                success: true,
                message: 'Port call rule created successfully',
                data: rule
            });

        } catch (error) {
            console.error('Create port call rule error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to create port call rule'
            });
        }
    }
);

/**
 * @route   GET /api/rules/sequence
 * @desc    Get all sequence rules
 * @access  Private
 */
router.get('/sequence', requireAuth, async (req, res) => {
    try {
        const rules = await SequenceRule.find({ isActive: true })
            .sort({ priority: -1, effectiveFrom: -1 });

        res.json({
            success: true,
            count: rules.length,
            data: rules
        });

    } catch (error) {
        console.error('Get sequence rules error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to get sequence rules'
        });
    }
});

/**
 * @route   POST /api/rules/sequence
 * @desc    Create sequence rule
 * @access  Private (Admin only)
 */
router.post(
    '/sequence',
    [
        requireAuth,
        body('sequenceId').notEmpty(),
        body('name').notEmpty(),
        body('enforcement').isIn(['HARD', 'SOFT']),
        body('effectiveFrom').isISO8601()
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

            // Check admin permission
            if (!['admin', 'super-admin'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Admin access required'
                });
            }

            const rule = new SequenceRule({
                ...req.body,
                createdBy: req.user._id
            });

            await rule.save();

            res.status(201).json({
                success: true,
                message: 'Sequence rule created successfully',
                data: rule
            });

        } catch (error) {
            console.error('Create sequence rule error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to create sequence rule'
            });
        }
    }
);

/**
 * @route   DELETE /api/rules/:type/:id
 * @desc    Soft delete a rule (set isActive = false)
 * @access  Private (Admin only)
 */
router.delete(
    '/:type/:id',
    [
        requireAuth,
        param('type').isIn(['business', 'port-call', 'sequence']),
        param('id').isMongoId()
    ],
    async (req, res) => {
        try {
            // Check admin permission
            if (!['admin', 'super-admin'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Admin access required'
                });
            }

            const { type, id } = req.params;
            let Model;

            switch (type) {
                case 'business':
                    Model = BusinessRule;
                    break;
                case 'port-call':
                    Model = PortCallRule;
                    break;
                case 'sequence':
                    Model = SequenceRule;
                    break;
            }

            const rule = await Model.findByIdAndUpdate(
                id,
                { isActive: false, updatedBy: req.user._id },
                { new: true }
            );

            if (!rule) {
                return res.status(404).json({
                    success: false,
                    message: 'Rule not found'
                });
            }

            res.json({
                success: true,
                message: 'Rule deactivated successfully'
            });

        } catch (error) {
            console.error('Delete rule error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to delete rule'
            });
        }
    }
);

module.exports = router;
