const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const { oceanFreightEstimate, getRouteDistance } = require('../services/costService.ocean');
const { requireAuth } = require('../middleware/auth');

/**
 * @route   POST /api/costs/oceanEstimate
 * @desc    Calculate ocean freight estimate
 * @access  Private
 */
router.post(
    '/oceanEstimate',
    [
        requireAuth,
        body('loadPortCode').notEmpty().withMessage('loadPortCode is required'),
        body('dischargePortCode').notEmpty().withMessage('dischargePortCode is required'),
        body('tons').isFloat({ min: 0 }).withMessage('tons must be a non-negative number'),
        body('vesselType').notEmpty().withMessage('vesselType is required'),
        body('vesselDailyCharterUsd').optional().isFloat({ min: 0 }),
        body('speedKts').optional().isFloat({ min: 0 }),
        body('extraDeviationNm').optional().isFloat({ min: 0 }),
        body('useDate').optional().isISO8601(),
        body('fuelType').optional().isIn(['VLSFO', 'HSFO', 'HFO', 'MGO', 'LNG'])
    ],
    async (req, res) => {
        try {
            // Validate input
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            const params = {
                loadPortCode: req.body.loadPortCode,
                dischargePortCode: req.body.dischargePortCode,
                tons: parseFloat(req.body.tons),
                vesselType: req.body.vesselType,
                vesselDailyCharterUsd: req.body.vesselDailyCharterUsd ? parseFloat(req.body.vesselDailyCharterUsd) : null,
                speedKts: req.body.speedKts ? parseFloat(req.body.speedKts) : null,
                extraDeviationNm: req.body.extraDeviationNm ? parseFloat(req.body.extraDeviationNm) : 0,
                useDate: req.body.useDate ? new Date(req.body.useDate) : new Date(),
                fuelType: req.body.fuelType || 'VLSFO'
            };

            const result = await oceanFreightEstimate(params);

            res.json({
                success: true,
                data: result
            });

        } catch (error) {
            console.error('Ocean estimate error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to calculate ocean freight estimate'
            });
        }
    }
);

/**
 * @route   GET /api/costs/distance
 * @desc    Get route distance between two ports
 * @access  Private
 */
router.get(
    '/distance',
    [
        requireAuth,
        query('origin').notEmpty().withMessage('origin is required'),
        query('dest').notEmpty().withMessage('dest is required'),
        query('useDate').optional().isISO8601()
    ],
    async (req, res) => {
        try {
            // Validate input
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            const { origin, dest, useDate } = req.query;
            const date = useDate ? new Date(useDate) : new Date();

            const result = await getRouteDistance(origin, dest, date);

            res.json({
                success: true,
                data: result
            });

        } catch (error) {
            console.error('Route distance error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to get route distance'
            });
        }
    }
);

/**
 * @route   POST /api/costs/test-ocean
 * @desc    Test ocean freight calculation (no auth required)
 * @access  Public
 */
router.post('/test-ocean', async (req, res) => {
    try {
        // Use default test parameters or from request body
        const params = {
            loadPortCode: req.body.loadPortCode || 'AUS_HAYPOINT',
            dischargePortCode: req.body.dischargePortCode || 'PARADIP',
            tons: req.body.tons || 100000,
            vesselType: req.body.vesselType || 'CAPE',
            extraDeviationNm: req.body.extraDeviationNm || 0,
            useDate: req.body.useDate ? new Date(req.body.useDate) : new Date(),
            fuelType: req.body.fuelType || 'VLSFO'
        };

        console.log('Testing ocean freight with params:', params);

        const result = await oceanFreightEstimate(params);

        res.json({
            success: true,
            message: 'Ocean freight calculation successful',
            data: result,
            testParams: params
        });

    } catch (error) {
        console.error('Test ocean freight error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to calculate ocean freight',
            error: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});

/**
 * @route   GET /api/costs/test-distance
 * @desc    Test route distance lookup (no auth required)
 * @access  Public
 */
router.get('/test-distance', async (req, res) => {
    try {
        const origin = req.query.origin || 'AUS_HAYPOINT';
        const dest = req.query.dest || 'PARADIP';
        const useDate = req.query.useDate ? new Date(req.query.useDate) : new Date();

        console.log(`Testing route distance: ${origin} → ${dest}`);

        const result = await getRouteDistance(origin, dest, useDate);

        res.json({
            success: true,
            message: 'Route distance lookup successful',
            data: result
        });

    } catch (error) {
        console.error('Test route distance error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to get route distance'
        });
    }
});

module.exports = router;
