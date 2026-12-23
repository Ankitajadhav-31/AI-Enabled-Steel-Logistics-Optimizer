/**
 * AI Prediction Routes
 * 
 * Endpoints for delay prediction, demurrage estimation, and model management
 */

const express = require('express');
const router = express.Router();
const aiPredictorService = require('../services/aiPredictor/aiPredictorService');
const AiPredictionLog = require('../models/AiPredictionLog');
const AiModelRegistry = require('../models/AiModelRegistry');

/**
 * POST /api/ai/predict/delay
 * Predict pre-berthing waiting time
 */
router.post('/predict/delay', async (req, res) => {
    const startTime = Date.now();

    try {
        const input = req.body;

        // Validate required fields
        if (!input.dischargePort) {
            return res.status(400).json({ error: 'dischargePort is required' });
        }

        // Make prediction
        const result = await aiPredictorService.predictDelay(input);

        // Log prediction
        await AiPredictionLog.logPrediction({
            predictionType: 'delay',
            input,
            output: result,
            modelVersion: result.modelVersion,
            vesselId: input.vesselId,
            voyageNo: input.voyageNo,
            dischargePort: input.dischargePort,
            requestedBy: req.user?._id,
            requestSource: 'api',
            responseTimeMs: Date.now() - startTime,
            fromCache: result.fromCache
        });

        res.json(result);
    } catch (error) {
        console.error('Delay prediction error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/ai/predict/demurrage
 * Predict expected demurrage cost
 */
router.post('/predict/demurrage', async (req, res) => {
    const startTime = Date.now();

    try {
        const input = req.body;

        // If no predictedWaitHours provided, get delay prediction first
        if (!input.predictedWaitHours) {
            const delayResult = await aiPredictorService.predictDelay(input);
            input.predictedWaitHours = delayResult.predictedWaitHours;
        }

        const result = await aiPredictorService.predictDemurrage(input);

        // Log prediction
        await AiPredictionLog.logPrediction({
            predictionType: 'demurrage',
            input,
            output: result,
            modelVersion: result.modelVersion,
            vesselId: input.vesselId,
            voyageNo: input.voyageNo,
            dischargePort: input.leg?.dischargePort || input.dischargePort,
            requestedBy: req.user?._id,
            requestSource: 'api',
            responseTimeMs: Date.now() - startTime,
            fromCache: result.fromCache
        });

        res.json(result);
    } catch (error) {
        console.error('Demurrage prediction error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/ai/predict/batch
 * Batch prediction for optimizer
 */
router.post('/predict/batch', async (req, res) => {
    const startTime = Date.now();

    try {
        const { legs } = req.body;

        if (!legs || !Array.isArray(legs)) {
            return res.status(400).json({ error: 'legs array is required' });
        }

        const results = await aiPredictorService.predictBatch(legs);

        // Log batch prediction
        await AiPredictionLog.logPrediction({
            predictionType: 'batch',
            input: { legCount: legs.length },
            output: {
                successCount: results.filter(r => r.success).length,
                failCount: results.filter(r => !r.success).length
            },
            requestedBy: req.user?._id,
            requestSource: 'optimizer',
            responseTimeMs: Date.now() - startTime
        });

        res.json({
            predictions: results,
            totalLegs: legs.length,
            successCount: results.filter(r => r.success).length,
            processingTimeMs: Date.now() - startTime
        });
    } catch (error) {
        console.error('Batch prediction error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/ai/train
 * Trigger model retraining (Admin only)
 */
router.post('/train', async (req, res) => {
    try {
        // TODO: Add admin authentication check

        const result = await aiPredictorService.train();
        res.json(result);
    } catch (error) {
        console.error('Training error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/ai/models
 * List model versions and metrics
 */
router.get('/models', async (req, res) => {
    try {
        // Get from file registry
        const fileRegistry = aiPredictorService.getModelRegistry();

        // Get from database
        const dbModels = await AiModelRegistry.find()
            .sort({ trainingDate: -1 })
            .limit(20)
            .lean();

        res.json({
            fileRegistry,
            dbModels,
            totalModels: fileRegistry.length + dbModels.length
        });
    } catch (error) {
        console.error('Get models error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/ai/backtest
 * Run backtest on historical data
 */
router.get('/backtest', async (req, res) => {
    try {
        const { modelVersion } = req.query;

        const result = await aiPredictorService.evaluate(modelVersion);

        res.json(result);
    } catch (error) {
        console.error('Backtest error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/ai/stats
 * Get prediction statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const { days = 30 } = req.query;

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        // Get prediction counts by type
        const predictionStats = await AiPredictionLog.aggregate([
            {
                $match: {
                    createdAt: { $gte: startDate }
                }
            },
            {
                $group: {
                    _id: '$predictionType',
                    count: { $sum: 1 },
                    avgResponseTime: { $avg: '$responseTimeMs' },
                    cacheHitRate: {
                        $avg: { $cond: ['$fromCache', 1, 0] }
                    }
                }
            }
        ]);

        // Get accuracy metrics
        const accuracyMetrics = await AiPredictionLog.getAccuracyMetrics({
            startDate: startDate.toISOString()
        });

        res.json({
            period: `Last ${days} days`,
            predictionStats,
            accuracyMetrics
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/ai/health
 * Check AI service health
 */
router.get('/health', async (req, res) => {
    try {
        const registry = aiPredictorService.getModelRegistry();
        const hasDelayModel = registry.some(m => m.name_base === 'port_delay_xgb');
        const hasDemurrageModel = registry.some(m => m.name_base === 'demurrage_xgb');

        res.json({
            status: 'ok',
            modelsAvailable: {
                delay: hasDelayModel,
                demurrage: hasDemurrageModel
            },
            totalModels: registry.length,
            trainingInProgress: aiPredictorService.trainingInProgress
        });
    } catch (error) {
        res.status(500).json({
            status: 'error',
            error: error.message
        });
    }
});

module.exports = router;
