/**
 * AI Predictor Client
 * Integrates with AI delay prediction service with caching
 */

const axios = require('axios');
const redis = require('../../config/redis');
const logger = require('../../utils/logger');

const AI_PREDICTOR_URL = process.env.AI_PREDICTOR_URL || 'http://localhost:5000/api/ai/predict/delay';
const AI_PREDICTION_CACHE_TTL = Number(process.env.AI_PREDICTION_CACHE_TTL || 3600); // 1 hour

/**
 * Predict pre-berthing delay for vessel at port
 */
async function predictDelay(vesselId, portCode, eta) {
    const cacheKey = `ai:delay:${vesselId}:${portCode}:${getDateWindow(eta)}`;

    try {
        // Check cache first
        const cached = await redis.get(cacheKey);
        if (cached) {
            logger.debug('AI prediction cache hit', { vesselId, portCode });
            return JSON.parse(cached);
        }

        // Call AI service
        logger.debug('Calling AI predictor service', { vesselId, portCode, eta });
        const response = await axios.post(AI_PREDICTOR_URL, {
            vesselId,
            portCode,
            eta,
            features: {
                // Add relevant features
                dayOfWeek: new Date(eta).getDay(),
                month: new Date(eta).getMonth() + 1
            }
        }, {
            timeout: 5000
        });

        const prediction = {
            predictedPreBerthingHoursMean: response.data.predictedHours || response.data.meanHours || 18,
            p90: response.data.p90 || response.data.predictedHours * 1.5 || 27,
            confidence: response.data.confidence || 0.7,
            source: 'ai_model'
        };

        // Cache result
        await redis.set(cacheKey, JSON.stringify(prediction), { EX: AI_PREDICTION_CACHE_TTL });

        return prediction;

    } catch (error) {
        logger.warn('AI prediction failed, using fallback', {
            error: error.message,
            vesselId,
            portCode
        });

        // Fallback to historical averages
        return getFallbackPrediction(portCode);
    }
}

/**
 * Batch predict delays for multiple vessel-port combinations
 */
async function predictDelayBatch(predictions) {
    const results = {};

    // Process in parallel with limit
    const promises = predictions.map(async ({ vesselId, portCode, eta }) => {
        try {
            const prediction = await predictDelay(vesselId, portCode, eta);
            const key = `${vesselId}_${portCode}`;
            results[key] = prediction;
        } catch (error) {
            logger.error('Batch prediction failed for item', { vesselId, portCode, error: error.message });
        }
    });

    await Promise.all(promises);

    return results;
}

/**
 * Get fallback prediction based on historical data
 */
function getFallbackPrediction(portCode) {
    const historicalAverages = {
        'PARADIP': { meanHours: 18, p90: 36 },
        'VIZAG': { meanHours: 14, p90: 30 },
        'GANGAVARAM': { meanHours: 16, p90: 32 },
        'HALDIA': { meanHours: 28, p90: 60 },
        'KOLKATA': { meanHours: 32, p90: 72 },
        'GOPALPUR': { meanHours: 20, p90: 40 }
    };

    const stats = historicalAverages[portCode] || { meanHours: 20, p90: 40 };

    return {
        predictedPreBerthingHoursMean: stats.meanHours,
        p90: stats.p90,
        confidence: 0.5,
        source: 'historical_fallback'
    };
}

/**
 * Get date window for caching (day precision)
 */
function getDateWindow(eta) {
    const date = new Date(eta);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Clear prediction cache for a specific port or vessel
 */
async function clearCache(pattern = 'ai:delay:*') {
    try {
        // Note: This is a simplified version
        // In production, use Redis SCAN for large datasets
        logger.info('Clearing AI prediction cache', { pattern });
        // await redis.del(pattern); // Implement proper pattern deletion
    } catch (error) {
        logger.error('Failed to clear cache', { error: error.message });
    }
}

module.exports = {
    predictDelay,
    predictDelayBatch,
    getFallbackPrediction,
    clearCache
};
