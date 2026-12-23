import api from '../api';

/**
 * Demurrage & Detention API Calls
 * Frontend service for demurrage cost estimation and berth event management
 */

/**
 * Estimate demurrage cost
 * @param {Object} payload - Estimation parameters
 * @param {string} payload.portCode - Port code
 * @param {string} payload.vesselId - Vessel identifier
 * @param {string} payload.arrival - Arrival time (ISO format)
 * @param {string} payload.berthStart - Berth start time (ISO format)
 * @param {number} payload.cargoTons - Cargo quantity in metric tons
 * @param {number} [payload.dischargeRateTpd] - Discharge rate in tons per day
 * @param {number} [payload.laytimeHours] - Allowed laytime in hours
 * @param {number} [payload.demurrageRateUsdPerDay] - Demurrage rate per day
 * @param {string} [payload.useDate] - Date for rate lookup (ISO format)
 * @param {boolean} [payload.includeWeatherDowntime] - Include weather delays
 * @param {boolean} [payload.useAi] - Use AI prediction for delays
 * @param {boolean} [payload.persist] - Persist cost run to database
 * @param {string} [payload.planId] - Associated plan ID
 * @param {number} [payload.storageDays] - Days cargo stored at port
 * @returns {Promise<Object>} Demurrage estimate result
 */
export const estimateDemurrage = async (payload) => {
    try {
        const response = await api.post('/demurrage/estimate', payload);
        return response.data;
    } catch (error) {
        console.error('Demurrage estimation error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Record actual berth event
 * @param {Object} payload - Berth event data
 * @param {string} payload.vesselId - Vessel identifier
 * @param {string} payload.portCode - Port code
 * @param {string} payload.arrivalTime - Arrival time (ISO format)
 * @param {string} payload.berthStart - Berth start time (ISO format)
 * @param {number} payload.cargoTons - Cargo quantity
 * @param {string} [payload.anchorageStart] - Anchorage start time
 * @param {string} [payload.berthEnd] - Berth end time
 * @param {string} [payload.dischargeCompletedAt] - Discharge completion time
 * @param {number} [payload.laytimeHoursApplied] - Laytime hours applied
 * @param {string} [payload.notes] - Additional notes
 * @returns {Promise<Object>} Created berth event
 */
export const recordBerthEvent = async (payload) => {
    try {
        const response = await api.post('/demurrage/record-event', payload);
        return response.data;
    } catch (error) {
        console.error('Record berth event error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get cost runs for a plan
 * @param {string} planId - Plan ID
 * @returns {Promise<Object>} List of cost runs
 */
export const getCostRuns = async (planId) => {
    try {
        const response = await api.get(`/demurrage/costruns/${planId}`);
        return response.data;
    } catch (error) {
        console.error('Get cost runs error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get sample demurrage estimate with AI prediction
 * @param {string} [vesselId] - Vessel ID
 * @param {string} [portCode] - Port code
 * @returns {Promise<Object>} Sample estimate
 */
export const getSampleEstimate = async (vesselId, portCode) => {
    try {
        const params = {};
        if (vesselId) params.vesselId = vesselId;
        if (portCode) params.portCode = portCode;

        const response = await api.get('/demurrage/estimate/sample', { params });
        return response.data;
    } catch (error) {
        console.error('Get sample estimate error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get AI model status
 * @returns {Promise<Object>} AI model status and capabilities
 */
export const getAiStatus = async () => {
    try {
        const response = await api.get('/demurrage/ai/status');
        return response.data;
    } catch (error) {
        console.error('Get AI status error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Format demurrage breakdown for display
 * @param {Object} data - Demurrage estimate data
 * @returns {Object} Formatted breakdown
 */
export const formatDemurrageBreakdown = (data) => {
    if (!data || !data.breakdown) {
        return null;
    }

    const { breakdown, aiPredictionUsed, aiPrediction } = data;

    return {
        waiting: {
            label: 'Pre-Berthing Wait',
            hours: breakdown.waitingHours || 0,
            description: 'Time waiting for berth availability'
        },
        unloading: {
            label: 'Discharge Duration',
            hours: breakdown.unloadingHours || 0,
            description: 'Time to unload cargo'
        },
        weather: {
            label: 'Weather Delays',
            hours: breakdown.weatherDelayHours || 0,
            description: 'Delays due to weather conditions'
        },
        laytime: {
            label: 'Allowed Laytime',
            hours: breakdown.laytimeHours || 0,
            description: 'Contractual allowed time'
        },
        excess: {
            label: 'Excess Hours (Demurrage)',
            hours: breakdown.excessHours || 0,
            description: 'Hours beyond allowed laytime'
        },
        demurrage: {
            label: 'Demurrage Cost',
            usd: breakdown.demurrageUsd || 0,
            inr: breakdown.demurrageInr || 0,
            days: breakdown.demurrageDays || 0,
            ratePerDay: data.demurrageRate?.rateUsdPerDay || 0
        },
        detention: {
            label: 'Detention Cost',
            usd: breakdown.detentionUsd || 0,
            days: breakdown.detentionDays || 0,
            description: 'Cost for cargo storage beyond free days'
        },
        total: {
            label: 'Total Cost',
            usd: breakdown.totalCostUsd || 0,
            inr: breakdown.totalCostInr || 0
        },
        ai: aiPredictionUsed ? {
            used: true,
            probDelay: aiPrediction?.probDelay || 0,
            expectedHours: aiPrediction?.expectedHours || 0,
            impact: aiPrediction?.aiImpactUsd || 0,
            confidence: aiPrediction?.confidence || 0,
            reasonScores: aiPrediction?.reasonScores || {}
        } : null,
        warnings: data.warnings || []
    };
};

/**
 * Calculate quick demurrage estimate
 * @param {Object} params - Quick estimate parameters
 * @returns {Promise<number>} Estimated demurrage cost in USD
 */
export const quickEstimate = async ({ portCode, waitingHours, cargoTons }) => {
    try {
        const arrival = new Date();
        const berthStart = new Date(arrival.getTime() + waitingHours * 60 * 60 * 1000);

        const result = await estimateDemurrage({
            portCode,
            arrival: arrival.toISOString(),
            berthStart: berthStart.toISOString(),
            cargoTons,
            includeWeatherDowntime: false,
            useAi: false
        });

        return result.data?.breakdown?.totalCostUsd || 0;
    } catch (error) {
        console.error('Quick estimate error:', error);
        return 0;
    }
};

export default {
    estimateDemurrage,
    recordBerthEvent,
    getCostRuns,
    getSampleEstimate,
    getAiStatus,
    formatDemurrageBreakdown,
    quickEstimate
};
