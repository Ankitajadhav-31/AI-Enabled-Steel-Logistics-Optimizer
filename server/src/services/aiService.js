/**
 * AI Service for Demurrage Prediction
 * 
 * This is a MOCK implementation. Replace with actual ML model integration.
 * 
 * Expected ML Model Integration:
 * - Input Features:
 *   - ETA (time of day, day of week, month)
 *   - Port code (port congestion patterns)
 *   - Vessel size/type
 *   - Historical average berth wait at port
 *   - Tidal windows
 *   - Seasonality (monsoon season in India)
 *   - Current port occupancy
 *   - Weather forecast
 * 
 * - Output:
 *   - probDelay: Probability of delay (0-1)
 *   - expectedHours: Expected waiting hours
 *   - reasonScores: Feature importance scores
 */

const BerthEvent = require('../models/BerthEvent');
const WeatherDelay = require('../models/WeatherDelay');

/**
 * Predict pre-berthing delay for a vessel
 * @param {Object} params
 * @param {string} params.vesselId - Vessel identifier
 * @param {string} params.portCode - Port code
 * @param {Date} params.eta - Estimated time of arrival
 * @param {number} [params.vesselSize] - Vessel size in DWT
 * @returns {Promise<Object>} Prediction result
 */
async function predictPreBerthingDelay({ vesselId, portCode, eta, vesselSize = 180000 }) {
    try {
        // TODO: Replace with actual ML model call
        // Example: const prediction = await mlModel.predict(features);

        // MOCK IMPLEMENTATION - Simulate realistic predictions
        const etaDate = new Date(eta);
        const hour = etaDate.getUTCHours();
        const dayOfWeek = etaDate.getUTCDay();
        const month = etaDate.getUTCMonth();

        // Get historical data for this port
        const historicalEvents = await BerthEvent.find({
            portCode: portCode.toUpperCase()
        })
            .sort({ arrivalTime: -1 })
            .limit(10)
            .lean();

        // Calculate average waiting time from historical data
        let avgWaitingHours = 8; // Default
        if (historicalEvents.length > 0) {
            const totalWaiting = historicalEvents.reduce((sum, event) => {
                if (event.arrivalTime && event.berthStart) {
                    const wait = (event.berthStart - event.arrivalTime) / (1000 * 60 * 60);
                    return sum + Math.max(0, wait);
                }
                return sum;
            }, 0);
            avgWaitingHours = totalWaiting / historicalEvents.length;
        }

        // Check for weather delays around ETA
        const weatherDelays = await WeatherDelay.getDelaysInRange(
            portCode,
            new Date(etaDate.getTime() - 24 * 60 * 60 * 1000), // 24h before
            new Date(etaDate.getTime() + 48 * 60 * 60 * 1000)  // 48h after
        );

        const weatherImpact = weatherDelays.reduce((sum, delay) => sum + delay.durationHours, 0);

        // Mock feature scores
        const reasonScores = {
            portCongestion: 0.35,
            tidalWindow: 0.25,
            weatherForecast: weatherImpact > 0 ? 0.30 : 0.15,
            seasonality: (month >= 5 && month <= 9) ? 0.20 : 0.10, // Monsoon season
            timeOfDay: (hour >= 6 && hour <= 18) ? 0.10 : 0.15, // Night arrivals wait longer
            vesselSize: vesselSize > 150000 ? 0.15 : 0.10,
            dayOfWeek: (dayOfWeek === 0 || dayOfWeek === 6) ? 0.12 : 0.08 // Weekend
        };

        // Calculate probability of delay (mock)
        const baseProb = 0.65;
        const weatherProb = weatherImpact > 0 ? 0.15 : 0;
        const congestionProb = avgWaitingHours > 12 ? 0.15 : 0.05;
        const probDelay = Math.min(0.95, baseProb + weatherProb + congestionProb);

        // Calculate expected hours (mock)
        let expectedHours = avgWaitingHours;

        // Adjust for time of day
        if (hour >= 22 || hour <= 6) {
            expectedHours += 4; // Night arrivals wait for daylight
        }

        // Adjust for weather
        expectedHours += weatherImpact * 0.5;

        // Adjust for vessel size
        if (vesselSize > 150000) {
            expectedHours += 2; // Larger vessels need specific berths
        }

        // Add some randomness (±20%)
        const variance = expectedHours * 0.2;
        expectedHours = expectedHours + (Math.random() - 0.5) * variance;
        expectedHours = Math.max(0, Math.round(expectedHours * 10) / 10);

        return {
            success: true,
            probDelay: Math.round(probDelay * 100) / 100,
            expectedHours: Math.round(expectedHours * 10) / 10,
            reasonScores,
            confidence: 0.75,
            modelVersion: 'mock-v1.0',
            features: {
                portCode,
                eta: etaDate.toISOString(),
                vesselSize,
                historicalAvgWait: Math.round(avgWaitingHours * 10) / 10,
                weatherDelaysDetected: weatherDelays.length,
                timeOfDay: hour,
                dayOfWeek,
                month
            },
            message: 'MOCK PREDICTION - Replace with actual ML model'
        };

    } catch (error) {
        console.error('AI prediction error:', error);
        // Return safe fallback
        return {
            success: false,
            probDelay: 0.5,
            expectedHours: 8,
            reasonScores: {
                portCongestion: 0.5,
                unknown: 0.5
            },
            confidence: 0.3,
            error: error.message,
            message: 'Fallback prediction due to error'
        };
    }
}

/**
 * Predict discharge delay
 * @param {Object} params
 * @returns {Promise<Object>} Prediction result
 */
async function predictDischargeDelay({ vesselId, portCode, cargoTons, dischargeRateTpd }) {
    // TODO: Implement discharge delay prediction
    // Factors: port equipment efficiency, cargo type, weather, labor availability

    return {
        success: true,
        probDelay: 0.3,
        expectedExtraHours: 2,
        reasonScores: {
            equipmentEfficiency: 0.4,
            weatherImpact: 0.3,
            laborAvailability: 0.3
        },
        message: 'MOCK PREDICTION - Discharge delay'
    };
}

/**
 * Get AI model status and capabilities
 */
function getModelStatus() {
    return {
        available: true,
        type: 'MOCK',
        version: 'mock-v1.0',
        capabilities: [
            'pre-berthing-delay',
            'discharge-delay'
        ],
        message: 'Using mock predictions. Integrate actual ML model for production.',
        integrationGuide: {
            inputFeatures: [
                'eta (ISO timestamp)',
                'portCode',
                'vesselSize (DWT)',
                'vesselType',
                'cargoTons',
                'historicalWaitTimes',
                'currentPortOccupancy',
                'tidalWindows',
                'weatherForecast',
                'seasonality'
            ],
            expectedOutput: {
                probDelay: 'float 0-1',
                expectedHours: 'float',
                reasonScores: 'object with feature importance',
                confidence: 'float 0-1'
            },
            modelEndpoint: 'http://ml-service:5001/predict/demurrage',
            notes: 'Replace predictPreBerthingDelay() function with actual API call'
        }
    };
}

module.exports = {
    predictPreBerthingDelay,
    predictDischargeDelay,
    getModelStatus
};
