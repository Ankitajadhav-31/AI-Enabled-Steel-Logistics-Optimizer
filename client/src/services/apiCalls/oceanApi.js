import api from '../api';

/**
 * Ocean Freight API Calls
 * Frontend service for ocean freight cost estimation
 */

/**
 * Estimate ocean freight cost
 * @param {Object} payload - Estimation parameters
 * @param {string} payload.loadPortCode - Loading port code
 * @param {string} payload.dischargePortCode - Discharge port code
 * @param {number} payload.tons - Cargo quantity in metric tons
 * @param {string} payload.vesselType - Vessel type (CAPE, PANAMAX, etc.)
 * @param {number} [payload.vesselDailyCharterUsd] - Override daily charter rate
 * @param {number} [payload.speedKts] - Vessel speed in knots
 * @param {number} [payload.extraDeviationNm] - Extra deviation distance
 * @param {string} [payload.useDate] - Date for rate lookup (ISO format)
 * @param {string} [payload.fuelType] - Fuel type (VLSFO, HSFO, MGO, LNG)
 * @returns {Promise<Object>} Cost estimation result
 */
export const estimateOceanCost = async (payload) => {
    try {
        const response = await api.post('/costs/oceanEstimate', payload);
        return response.data;
    } catch (error) {
        console.error('Ocean cost estimation error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get route distance between two ports
 * @param {string} origin - Origin port code
 * @param {string} dest - Destination port code
 * @param {string} [useDate] - Date for lookup (ISO format)
 * @returns {Promise<Object>} Route distance information
 */
export const getRouteDistance = async (origin, dest, useDate = null) => {
    try {
        const params = { origin, dest };
        if (useDate) {
            params.useDate = useDate;
        }

        const response = await api.get('/routes/distance', { params });
        return response.data;
    } catch (error) {
        console.error('Route distance error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Calculate ocean cost per ton for quick estimates
 * @param {string} loadPort - Loading port
 * @param {string} dischargePort - Discharge port
 * @param {string} vesselType - Vessel type
 * @returns {Promise<number>} Cost per ton in USD
 */
export const getOceanCostPerTon = async (loadPort, dischargePort, vesselType = 'CAPE') => {
    try {
        const result = await estimateOceanCost({
            loadPortCode: loadPort,
            dischargePortCode: dischargePort,
            tons: 100000, // Standard cargo size for per-ton calculation
            vesselType
        });

        return result.data?.breakdown?.totalUsdPerTon || 0;
    } catch (error) {
        console.error('Ocean cost per ton error:', error);
        return 0;
    }
};

/**
 * Batch estimate ocean costs for multiple routes
 * @param {Array<Object>} routes - Array of route objects
 * @returns {Promise<Array<Object>>} Array of cost estimates
 */
export const batchEstimateOceanCost = async (routes) => {
    try {
        const promises = routes.map(route => estimateOceanCost(route));
        const results = await Promise.allSettled(promises);

        return results.map((result, index) => ({
            route: routes[index],
            success: result.status === 'fulfilled',
            data: result.status === 'fulfilled' ? result.value.data : null,
            error: result.status === 'rejected' ? result.reason : null
        }));
    } catch (error) {
        console.error('Batch ocean cost estimation error:', error);
        throw error;
    }
};

/**
 * Get ocean cost breakdown for display
 * @param {Object} costData - Cost data from API
 * @returns {Object} Formatted breakdown for UI
 */
export const formatOceanCostBreakdown = (costData) => {
    if (!costData || !costData.breakdown) {
        return null;
    }

    const { breakdown } = costData;

    return {
        baseFreight: {
            label: 'Base Ocean Freight',
            usd: breakdown.baseFreightUsd || 0,
            perTon: breakdown.baseFreightUsdPerTon || 0
        },
        bunkerCost: {
            label: 'Bunker Cost',
            usd: breakdown.bunkerCostUsd || 0,
            perTon: breakdown.bunkerUsdPerTon || 0,
            details: `${breakdown.fuelTons?.toFixed(1) || 0} tons @ $${breakdown.bunkerUsdPerTon || 0}/ton`
        },
        charterCost: {
            label: 'Charter Cost',
            usd: breakdown.charterCostUsd || 0,
            perTon: breakdown.charterUsdPerTon || 0,
            details: `${breakdown.steamingDays?.toFixed(1) || 0} days @ $${breakdown.dailyCharterUsd?.toLocaleString() || 0}/day`
        },
        distance: {
            label: 'Distance',
            value: `${breakdown.totalDistanceNm?.toLocaleString() || 0} NM`,
            details: breakdown.extraDeviationNm > 0
                ? `(${breakdown.distanceNm} + ${breakdown.extraDeviationNm} deviation)`
                : null
        },
        total: {
            label: 'Total Ocean Cost',
            usd: costData.usd || 0,
            inr: costData.inr || 0,
            perTonUsd: breakdown.totalUsdPerTon || 0,
            perTonInr: breakdown.totalInrPerTon || 0
        },
        warnings: costData.warnings || []
    };
};

export default {
    estimateOceanCost,
    getRouteDistance,
    getOceanCostPerTon,
    batchEstimateOceanCost,
    formatOceanCostBreakdown
};
