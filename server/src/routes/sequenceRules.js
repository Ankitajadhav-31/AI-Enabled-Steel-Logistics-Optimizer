/**
 * Sequential Discharge Rules API Routes
 * 
 * Endpoints for validating Haldia sequencing and lightering requirements
 */

const express = require('express');
const router = express.Router();
const sequenceRuleEngine = require('../services/sequenceRuleEngine');
const SequenceRule = require('../models/SequenceRule');
const LighteringRule = require('../models/LighteringRule');
const PortHydrography = require('../models/PortHydrography');
const { protect, authorize } = require('../middleware/auth.middleware');

/**
 * POST /api/sequence-rules/validate
 * Validate a plan's vessel sequence against Haldia rules
 */
router.post('/validate', protect, async (req, res) => {
    try {
        const { vesselCalls, vesselType, laneCode, totalCargoTons, vesselId } = req.body;

        if (!vesselCalls || !Array.isArray(vesselCalls)) {
            return res.status(400).json({
                error: 'vesselCalls array is required'
            });
        }

        const plan = {
            vesselCalls,
            vesselType,
            laneCode,
            totalCargoTons: totalCargoTons || 0,
            vesselId
        };

        const result = await sequenceRuleEngine.checkSequentialRulesForPlan(plan);

        res.json(result);

    } catch (error) {
        console.error('Sequence validation error:', error);
        res.status(500).json({
            error: 'Sequence validation failed',
            message: error.message
        });
    }
});

/**
 * POST /api/sequence-rules/validate-sequence
 * Quick validation for optimizer (just port sequence)
 */
router.post('/validate-sequence', protect, async (req, res) => {
    try {
        const { portSequence, vesselType, laneCode } = req.body;

        if (!portSequence || !Array.isArray(portSequence)) {
            return res.status(400).json({
                error: 'portSequence array is required'
            });
        }

        const isValid = await sequenceRuleEngine.isSequenceValid(
            portSequence,
            vesselType,
            laneCode
        );

        res.json({ valid: isValid, portSequence });

    } catch (error) {
        console.error('Quick sequence validation error:', error);
        res.status(500).json({
            error: 'Validation failed',
            message: error.message
        });
    }
});

/**
 * GET /api/sequence-rules/lightering-recommendations/:portCode
 * Get lightering recommendations for a shallow port
 */
router.get('/lightering-recommendations/:portCode', protect, async (req, res) => {
    try {
        const { portCode } = req.params;
        const { vesselType, totalCargoTons } = req.query;

        const recommendations = await sequenceRuleEngine.getLighteringRecommendations(
            portCode,
            vesselType,
            parseFloat(totalCargoTons) || 0
        );

        res.json(recommendations);

    } catch (error) {
        console.error('Lightering recommendations error:', error);
        res.status(500).json({
            error: 'Failed to get recommendations',
            message: error.message
        });
    }
});

/**
 * GET /api/sequence-rules
 * Get all active sequence rules
 */
router.get('/', protect, async (req, res) => {
    try {
        const rules = await SequenceRule.getActiveRules();
        res.json(rules);
    } catch (error) {
        console.error('Get sequence rules error:', error);
        res.status(500).json({
            error: 'Failed to fetch rules',
            message: error.message
        });
    }
});

/**
 * GET /api/sequence-rules/lightering
 * Get all active lightering rules
 */
router.get('/lightering', protect, async (req, res) => {
    try {
        const { vesselType, lane } = req.query;

        let rules;
        if (vesselType || lane) {
            rules = await LighteringRule.getApplicableRules(vesselType, lane);
        } else {
            rules = await LighteringRule.find({ isActive: true })
                .sort({ priority: -1, effectiveFrom: -1 });
        }

        res.json(rules);
    } catch (error) {
        console.error('Get lightering rules error:', error);
        res.status(500).json({
            error: 'Failed to fetch lightering rules',
            message: error.message
        });
    }
});

/**
 * GET /api/sequence-rules/ports/hydrography
 * Get port hydrography data
 */
router.get('/ports/hydrography', protect, async (req, res) => {
    try {
        const { category, lighteringCapable } = req.query;

        const filter = { isActive: true };
        if (category) filter.category = category.toUpperCase();
        if (lighteringCapable !== undefined) {
            filter.lighteringCapable = lighteringCapable === 'true';
        }

        const ports = await PortHydrography.find(filter)
            .sort({ maxDraughtM: -1 });

        res.json(ports);
    } catch (error) {
        console.error('Get port hydrography error:', error);
        res.status(500).json({
            error: 'Failed to fetch port data',
            message: error.message
        });
    }
});

/**
 * POST /api/sequence-rules/clear-cache
 * Clear validation cache (admin only)
 */
router.post('/clear-cache', protect, authorize('admin'), async (req, res) => {
    try {
        sequenceRuleEngine.clearCache();
        res.json({ message: 'Cache cleared successfully' });
    } catch (error) {
        console.error('Clear cache error:', error);
        res.status(500).json({
            error: 'Failed to clear cache',
            message: error.message
        });
    }
});

module.exports = router;
