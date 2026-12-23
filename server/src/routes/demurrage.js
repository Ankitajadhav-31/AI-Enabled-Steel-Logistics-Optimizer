const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const demurrageService = require('../services/demurrageService');
const aiService = require('../services/aiService');
const BerthEvent = require('../models/BerthEvent');
const CostRunDemurrage = require('../models/CostRunDemurrage');

/**
 * @route   POST /api/demurrage/estimate
 * @desc    Calculate demurrage estimate
 * @access  Private (or public for testing)
 */
router.post(
    '/estimate',
    [
        body('portCode').notEmpty().withMessage('portCode is required'),
        body('arrival').isISO8601().withMessage('arrival must be a valid ISO date'),
        body('berthStart').isISO8601().withMessage('berthStart must be a valid ISO date'),
        body('cargoTons').isFloat({ min: 0 }).withMessage('cargoTons must be a positive number'),
        body('vesselId').optional().isString(),
        body('dischargeRateTpd').optional().isFloat({ min: 0 }),
        body('laytimeHours').optional().isFloat({ min: 0 }),
        body('demurrageRateUsdPerDay').optional().isFloat({ min: 0 }),
        body('useDate').optional().isISO8601(),
        body('includeWeatherDowntime').optional().isBoolean(),
        body('useAi').optional().isBoolean(),
        body('persist').optional().isBoolean(),
        body('planId').optional().isString(),
        body('storageDays').optional().isFloat({ min: 0 })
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

            const {
                portCode,
                vesselId,
                arrival,
                berthStart,
                cargoTons,
                dischargeRateTpd,
                laytimeHours,
                demurrageRateUsdPerDay,
                useDate,
                includeWeatherDowntime,
                useAi,
                persist,
                planId,
                storageDays
            } = req.body;

            // Get AI prediction if requested
            let aiPrediction = null;
            if (useAi) {
                const aiResult = await aiService.predictPreBerthingDelay({
                    vesselId: vesselId || 'UNKNOWN',
                    portCode,
                    eta: arrival
                });

                if (aiResult.success && aiResult.probDelay > 0.5) {
                    aiPrediction = {
                        probDelay: aiResult.probDelay,
                        expectedHours: aiResult.expectedHours,
                        reasonScores: aiResult.reasonScores,
                        confidence: aiResult.confidence
                    };
                }
            }

            // Calculate demurrage
            const result = await demurrageService.estimateDemurrage({
                portCode,
                vesselId,
                arrival,
                berthStart,
                cargoTons: parseFloat(cargoTons),
                dischargeRateTpd: dischargeRateTpd ? parseFloat(dischargeRateTpd) : null,
                laytimeHours: laytimeHours ? parseFloat(laytimeHours) : null,
                demurrageRateUsdPerDay: demurrageRateUsdPerDay ? parseFloat(demurrageRateUsdPerDay) : null,
                useDate: useDate ? new Date(useDate) : new Date(),
                includeWeatherDowntime: includeWeatherDowntime || false,
                aiPrediction,
                storageDays: storageDays ? parseFloat(storageDays) : 0
            });

            // Persist cost run if requested and user is authenticated
            let costRunId = null;
            if (persist && req.user) {
                const costRun = await demurrageService.createCostRunDemurrage({
                    planId: planId || null,
                    vesselId: vesselId || null,
                    inputs: result.inputs,
                    outputs: result.breakdown,
                    aiPredictionUsed: result.aiPredictionUsed,
                    aiPrediction: result.aiPrediction,
                    createdBy: req.user._id
                });
                costRunId = costRun._id;
            }

            res.json({
                success: true,
                data: result,
                costRunId,
                persisted: !!costRunId
            });

        } catch (error) {
            console.error('Demurrage estimate error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to calculate demurrage estimate'
            });
        }
    }
);

/**
 * @route   POST /api/demurrage/record-event
 * @desc    Record actual berth event
 * @access  Private (port:update permission)
 */
router.post(
    '/record-event',
    [
        requireAuth,
        body('vesselId').notEmpty().withMessage('vesselId is required'),
        body('portCode').notEmpty().withMessage('portCode is required'),
        body('arrivalTime').isISO8601().withMessage('arrivalTime must be valid ISO date'),
        body('berthStart').isISO8601().withMessage('berthStart must be valid ISO date'),
        body('cargoTons').isFloat({ min: 0 }).withMessage('cargoTons must be positive'),
        body('anchorageStart').optional().isISO8601(),
        body('berthEnd').optional().isISO8601(),
        body('dischargeCompletedAt').optional().isISO8601(),
        body('laytimeHoursApplied').optional().isFloat({ min: 0 }),
        body('notes').optional().isString()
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

            const berthEvent = new BerthEvent({
                ...req.body,
                recordedBy: req.user._id
            });

            await berthEvent.save();

            res.json({
                success: true,
                message: 'Berth event recorded successfully',
                data: berthEvent
            });

        } catch (error) {
            console.error('Record berth event error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to record berth event'
            });
        }
    }
);

/**
 * @route   GET /api/demurrage/costruns/:planId
 * @desc    Get cost runs for a plan
 * @access  Private
 */
router.get(
    '/costruns/:planId',
    requireAuth,
    async (req, res) => {
        try {
            const { planId } = req.params;

            const costRuns = await CostRunDemurrage.find({ planId })
                .populate('createdBy', 'name email')
                .sort({ createdAt: -1 });

            res.json({
                success: true,
                count: costRuns.length,
                data: costRuns
            });

        } catch (error) {
            console.error('Get cost runs error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to retrieve cost runs'
            });
        }
    }
);

/**
 * @route   GET /api/demurrage/estimate/sample
 * @desc    Demo route to test AI predictions
 * @access  Public (for testing)
 */
router.get('/estimate/sample', async (req, res) => {
    try {
        const { vesselId, portCode } = req.query;

        // Get AI prediction
        const aiPrediction = await aiService.predictPreBerthingDelay({
            vesselId: vesselId || 'MV_DEMO_VESSEL',
            portCode: portCode || 'PARADIP',
            eta: new Date()
        });

        // Sample demurrage calculation
        const sampleEstimate = await demurrageService.estimateDemurrage({
            portCode: portCode || 'PARADIP',
            vesselId: vesselId || 'MV_DEMO_VESSEL',
            arrival: new Date(),
            berthStart: new Date(Date.now() + 12 * 60 * 60 * 1000), // +12 hours
            cargoTons: 50000,
            includeWeatherDowntime: false,
            aiPrediction: aiPrediction.success ? {
                probDelay: aiPrediction.probDelay,
                expectedHours: aiPrediction.expectedHours,
                reasonScores: aiPrediction.reasonScores
            } : null
        });

        res.json({
            success: true,
            message: 'Sample demurrage estimate with AI prediction',
            aiPrediction,
            demurrageEstimate: sampleEstimate
        });

    } catch (error) {
        console.error('Sample estimate error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to generate sample estimate'
        });
    }
});

/**
 * @route   GET /api/demurrage/ai/status
 * @desc    Get AI model status
 * @access  Public
 */
router.get('/ai/status', (req, res) => {
    const status = aiService.getModelStatus();
    res.json({
        success: true,
        data: status
    });
});

/**
 * @route   GET /api/demurrage/rates/debug
 * @desc    Debug endpoint to check demurrage rates
 * @access  Public
 */
router.get('/rates/debug', async (req, res) => {
    try {
        const DemurrageRate = require('../models/DemurrageRate');

        const allRates = await DemurrageRate.find({});
        const paradipRate = await DemurrageRate.getActiveRate('PARADIP', new Date());

        res.json({
            success: true,
            totalRates: allRates.length,
            allRates: allRates.map(r => ({
                portCode: r.portCode,
                rateUsdPerDay: r.rateUsdPerDay,
                effectiveFrom: r.effectiveFrom,
                effectiveTo: r.effectiveTo
            })),
            paradipRate: paradipRate ? {
                portCode: paradipRate.portCode,
                rateUsdPerDay: paradipRate.rateUsdPerDay,
                effectiveFrom: paradipRate.effectiveFrom
            } : null,
            currentDate: new Date()
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
