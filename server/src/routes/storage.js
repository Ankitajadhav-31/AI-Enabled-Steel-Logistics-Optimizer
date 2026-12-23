const express = require('express');
const router = express.Router();
const { body, query, param, validationResult } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const storageService = require('../services/storageService');
const StockLot = require('../models/StockLot');

/**
 * @route   GET /api/storage/port/:portCode/ageSummary
 * @desc    Get aging buckets and summary for a port
 * @access  Public (or Private based on requirements)
 */
router.get(
    '/port/:portCode/ageSummary',
    [
        param('portCode').notEmpty().withMessage('portCode is required'),
        query('asOf').optional().isISO8601().withMessage('asOf must be valid ISO date')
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

            const { portCode } = req.params;
            const asOf = req.query.asOf ? new Date(req.query.asOf) : new Date();

            const agedLots = await storageService.ageStockLots(portCode, asOf);

            // Calculate summary
            const ageBuckets = {
                '<7': 0,
                '7-14': 0,
                '15-30': 0,
                '>30': 0
            };

            let totalTons = 0;
            let totalAvailableTons = 0;

            agedLots.forEach(lot => {
                ageBuckets[lot.ageBucket] += lot.availableTons;
                totalTons += lot.tons;
                totalAvailableTons += lot.availableTons;
            });

            res.json({
                success: true,
                portCode: portCode.toUpperCase(),
                asOfDate: asOf.toISOString(),
                summary: {
                    totalLots: agedLots.length,
                    totalTons,
                    totalAvailableTons,
                    ageBuckets
                },
                lots: agedLots
            });

        } catch (error) {
            console.error('Age summary error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to get age summary'
            });
        }
    }
);

/**
 * @route   POST /api/storage/port/:portCode/estimate
 * @desc    Calculate storage cost estimate
 * @access  Public (or Private)
 */
router.post(
    '/port/:portCode/estimate',
    [
        param('portCode').notEmpty().withMessage('portCode is required'),
        query('asOf').optional().isISO8601(),
        body('considerFreeDays').optional().isBoolean()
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

            const { portCode } = req.params;
            const asOf = req.query.asOf ? new Date(req.query.asOf) : new Date();
            const considerFreeDays = req.body.considerFreeDays !== false;

            const result = await storageService.calculateStorageCost({
                portCode,
                asOfDate: asOf,
                considerFreeDays
            });

            res.json(result);

        } catch (error) {
            console.error('Storage estimate error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to calculate storage cost'
            });
        }
    }
);

/**
 * @route   POST /api/storage/allocate
 * @desc    Allocate tons using FIFO/LIFO
 * @access  Private (planner)
 */
router.post(
    '/allocate',
    [
        body('portCode').notEmpty().withMessage('portCode is required'),
        body('requiredTons').isFloat({ min: 0 }).withMessage('requiredTons must be positive'),
        body('mode').optional().isIn(['FIFO', 'LIFO']).withMessage('mode must be FIFO or LIFO'),
        body('preferQuality').optional().isString(),
        body('allowPartial').optional().isBoolean(),
        body('preferFreshDays').optional().isInt({ min: 0 })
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

            const {
                portCode,
                requiredTons,
                mode = 'FIFO',
                preferQuality,
                allowPartial = true,
                preferFreshDays
            } = req.body;

            const result = await storageService.allocateTonsFIFO(portCode, requiredTons, {
                mode,
                preferQuality,
                allowPartial,
                preferFreshDays
            });

            res.json(result);

        } catch (error) {
            console.error('Allocation error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to allocate tons'
            });
        }
    }
);

/**
 * @route   POST /api/storage/consume
 * @desc    Consume allocated lots
 * @access  Private (planner/execution)
 */
router.post(
    '/consume',
    [
        requireAuth,
        body('portCode').notEmpty().withMessage('portCode is required'),
        body('allocation').isArray().withMessage('allocation must be an array'),
        body('planId').optional().isString(),
        body('dispatchDate').optional().isISO8601(),
        body('destination').optional().isString()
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

            const result = await storageService.consumeFromLots({
                ...req.body,
                createdBy: req.user._id
            });

            res.json(result);

        } catch (error) {
            console.error('Consume lots error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to consume lots'
            });
        }
    }
);

/**
 * @route   GET /api/storage/lot/:lotId
 * @desc    Get lot details and age
 * @access  Public
 */
router.get(
    '/lot/:lotId',
    [
        param('lotId').notEmpty().withMessage('lotId is required')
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

            const { lotId } = req.params;
            const lot = await StockLot.findOne({ lotId });

            if (!lot) {
                return res.status(404).json({
                    success: false,
                    message: 'Lot not found'
                });
            }

            const ageDays = lot.getAgeDays();
            const ageBucket = lot.getAgeBucket();

            res.json({
                success: true,
                lot: {
                    lotId: lot.lotId,
                    portCode: lot.portCode,
                    tons: lot.tons,
                    usedTons: lot.usedTons,
                    availableTons: lot.tons - lot.usedTons,
                    arrivalDate: lot.arrivalAtPort,
                    ageDays,
                    ageBucket,
                    qualityGrade: lot.qualityGrade,
                    supplier: lot.supplier,
                    vesselId: lot.vesselId,
                    status: lot.status
                }
            });

        } catch (error) {
            console.error('Get lot error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to get lot details'
            });
        }
    }
);

/**
 * @route   POST /api/storage/snapshot/:portCode
 * @desc    Create aging snapshot
 * @access  Private
 */
router.post(
    '/snapshot/:portCode',
    [
        requireAuth,
        param('portCode').notEmpty(),
        body('asOf').optional().isISO8601()
    ],
    async (req, res) => {
        try {
            const { portCode } = req.params;
            const asOf = req.body.asOf ? new Date(req.body.asOf) : new Date();

            const snapshot = await storageService.createAgingSnapshot(portCode, asOf);

            res.json({
                success: true,
                snapshot
            });

        } catch (error) {
            console.error('Create snapshot error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to create snapshot'
            });
        }
    }
);

module.exports = router;
