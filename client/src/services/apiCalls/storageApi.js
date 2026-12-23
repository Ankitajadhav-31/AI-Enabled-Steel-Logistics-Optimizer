import api from '../api';

/**
 * Storage & Stock Aging API Calls
 * Frontend service for storage cost estimation and stock management
 */

/**
 * Get age summary for a port
 * @param {string} portCode - Port code
 * @param {string} [asOf] - ISO date string
 * @returns {Promise<Object>} Age summary with buckets
 */
export const getAgeSummary = async (portCode, asOf = null) => {
    try {
        const params = {};
        if (asOf) params.asOf = asOf;

        const response = await api.get(`/storage/port/${portCode}/ageSummary`, { params });
        return response.data;
    } catch (error) {
        console.error('Get age summary error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Estimate storage cost for a port
 * @param {string} portCode - Port code
 * @param {string} [asOf] - ISO date string
 * @param {boolean} [considerFreeDays] - Whether to apply free days
 * @returns {Promise<Object>} Storage cost estimate
 */
export const estimateStorageCost = async (portCode, asOf = null, considerFreeDays = true) => {
    try {
        const params = {};
        if (asOf) params.asOf = asOf;

        const response = await api.post(
            `/storage/port/${portCode}/estimate`,
            { considerFreeDays },
            { params }
        );
        return response.data;
    } catch (error) {
        console.error('Storage cost estimation error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Allocate tons using FIFO or LIFO
 * @param {Object} payload - Allocation parameters
 * @param {string} payload.portCode - Port code
 * @param {number} payload.requiredTons - Tons to allocate
 * @param {string} [payload.mode] - 'FIFO' or 'LIFO'
 * @param {string} [payload.preferQuality] - Preferred quality grade
 * @param {boolean} [payload.allowPartial] - Allow partial allocation
 * @param {number} [payload.preferFreshDays] - Prefer stock under X days old
 * @returns {Promise<Object>} Allocation result
 */
export const allocateTons = async (payload) => {
    try {
        const response = await api.post('/storage/allocate', payload);
        return response.data;
    } catch (error) {
        console.error('Allocation error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Consume allocated lots
 * @param {Object} payload - Consumption data
 * @param {string} payload.portCode - Port code
 * @param {Array} payload.allocation - Array of {lotId, tonsTaken}
 * @param {string} [payload.planId] - Associated plan ID
 * @param {string} [payload.dispatchDate] - Dispatch date (ISO)
 * @param {string} [payload.destination] - Destination plant
 * @returns {Promise<Object>} Consumption result
 */
export const consumeLots = async (payload) => {
    try {
        const response = await api.post('/storage/consume', payload);
        return response.data;
    } catch (error) {
        console.error('Consume lots error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get lot details
 * @param {string} lotId - Lot ID
 * @returns {Promise<Object>} Lot details with age
 */
export const getLotDetails = async (lotId) => {
    try {
        const response = await api.get(`/storage/lot/${lotId}`);
        return response.data;
    } catch (error) {
        console.error('Get lot details error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Create aging snapshot
 * @param {string} portCode - Port code
 * @param {string} [asOf] - ISO date string
 * @returns {Promise<Object>} Created snapshot
 */
export const createSnapshot = async (portCode, asOf = null) => {
    try {
        const payload = {};
        if (asOf) payload.asOf = asOf;

        const response = await api.post(`/storage/snapshot/${portCode}`, payload);
        return response.data;
    } catch (error) {
        console.error('Create snapshot error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Format storage cost breakdown for display
 * @param {Object} data - Storage cost data from API
 * @returns {Object} Formatted breakdown
 */
export const formatStorageBreakdown = (data) => {
    if (!data || !data.summary) {
        return null;
    }

    const { summary, ageBuckets, lotBreakdown } = data;

    return {
        summary: {
            totalLots: summary.totalLots,
            totalTons: summary.totalTons,
            availableTons: summary.totalAvailableTons,
            utilizationPercent: parseFloat(summary.utilizationPercent),
            baseStorageCost: summary.baseStorageCostInr,
            overflowPenalty: summary.overflowPenaltyInr,
            totalCost: summary.totalCostInr,
            averageAge: summary.averageAgeDays
        },
        ageBuckets: {
            fresh: ageBuckets['<7'] || 0,
            normal: ageBuckets['7-14'] || 0,
            aging: ageBuckets['15-30'] || 0,
            critical: ageBuckets['>30'] || 0
        },
        lots: lotBreakdown.map(lot => ({
            lotId: lot.lotId,
            tons: lot.tons,
            availableTons: lot.availableTons,
            ageDays: lot.ageDays,
            ageBucket: lot.ageBucket,
            chargeableDays: lot.chargeableDays,
            storageCost: lot.storageCostInr,
            costPerTon: lot.costPerTon,
            qualityGrade: lot.qualityGrade
        })),
        warnings: data.warnings || []
    };
};

/**
 * Get age bucket color for UI
 * @param {string} bucket - Age bucket key
 * @returns {string} Tailwind color class
 */
export const getAgeBucketColor = (bucket) => {
    const colors = {
        '<7': 'bg-green-100 text-green-800',
        '7-14': 'bg-blue-100 text-blue-800',
        '15-30': 'bg-yellow-100 text-yellow-800',
        '>30': 'bg-red-100 text-red-800'
    };
    return colors[bucket] || 'bg-gray-100 text-gray-800';
};

/**
 * Get age bucket label
 * @param {string} bucket - Age bucket key
 * @returns {string} Human-readable label
 */
export const getAgeBucketLabel = (bucket) => {
    const labels = {
        '<7': 'Fresh (<7 days)',
        '7-14': 'Normal (7-14 days)',
        '15-30': 'Aging (15-30 days)',
        '>30': 'Critical (>30 days)'
    };
    return labels[bucket] || bucket;
};

export default {
    getAgeSummary,
    estimateStorageCost,
    allocateTons,
    consumeLots,
    getLotDetails,
    createSnapshot,
    formatStorageBreakdown,
    getAgeBucketColor,
    getAgeBucketLabel
};
