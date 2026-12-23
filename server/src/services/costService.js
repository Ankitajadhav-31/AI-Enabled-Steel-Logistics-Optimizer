const { oceanFreightEstimate } = require('./costService.ocean');

/**
 * Main Cost Service
 * Integrates ocean freight calculations with other cost components
 */

/**
 * Calculate ocean cost for a leg
 * Wrapper function for compatibility with existing code
 * 
 * @param {Object} leg - Leg details
 * @param {string} leg.loadPort - Loading port code
 * @param {string} leg.dischargePort - Discharge port code
 * @param {number} leg.quantity - Cargo quantity in MT
 * @param {string} leg.vesselType - Vessel type
 * @param {Date} leg.date - Date for rate lookup
 * @returns {Promise<Object>} Ocean cost breakdown
 */
async function oceanCost(leg) {
    try {
        const params = {
            loadPortCode: leg.loadPort,
            dischargePortCode: leg.dischargePort,
            tons: leg.quantity || 0,
            vesselType: leg.vesselType || 'CAPE',
            vesselDailyCharterUsd: leg.dailyCharterUsd || null,
            speedKts: leg.speedKts || null,
            extraDeviationNm: leg.extraDeviationNm || 0,
            useDate: leg.date || new Date(),
            fuelType: leg.fuelType || 'VLSFO'
        };

        const result = await oceanFreightEstimate(params);

        return {
            totalUsd: result.usd,
            totalInr: result.inr,
            perTonUsd: result.breakdown.totalUsdPerTon || 0,
            perTonInr: result.breakdown.totalInrPerTon || 0,
            breakdown: {
                baseFreight: result.breakdown.baseFreightUsd || 0,
                bunkerCost: result.breakdown.bunkerCostUsd || 0,
                charterCost: result.breakdown.charterCostUsd || 0,
                distanceNm: result.breakdown.totalDistanceNm || 0,
                steamingDays: result.breakdown.steamingDays || 0
            },
            warnings: result.warnings
        };
    } catch (error) {
        console.error('Ocean cost calculation error:', error);
        throw error;
    }
}

/**
 * Calculate rail freight cost
 * Placeholder - implement based on your existing rail cost logic
 */
async function railCost(leg) {
    // TODO: Implement rail cost calculation
    // This should use your existing rail freight rate logic
    return {
        totalUsd: 0,
        totalInr: 0,
        perTonUsd: 0,
        perTonInr: 0,
        breakdown: {}
    };
}

/**
 * Calculate port handling charges
 * Placeholder - implement based on your port charges logic
 */
async function portHandlingCost(port, quantity) {
    // TODO: Implement port handling cost
    // Include stevedoring, storage, demurrage, etc.
    return {
        totalUsd: 0,
        totalInr: 0,
        breakdown: {}
    };
}

/**
 * Compute total cost for a complete logistics plan
 * 
 * @param {Object} plan - Logistics plan with legs
 * @param {Array} plan.oceanLegs - Ocean transport legs
 * @param {Array} plan.railLegs - Rail transport legs
 * @param {Array} plan.ports - Port operations
 * @returns {Promise<Object>} Total cost breakdown
 */
async function computeTotalCost(plan) {
    try {
        const costs = {
            ocean: { totalUsd: 0, totalInr: 0, legs: [] },
            rail: { totalUsd: 0, totalInr: 0, legs: [] },
            port: { totalUsd: 0, totalInr: 0, operations: [] },
            total: { totalUsd: 0, totalInr: 0 }
        };

        // Calculate ocean costs
        if (plan.oceanLegs && plan.oceanLegs.length > 0) {
            for (const leg of plan.oceanLegs) {
                const legCost = await oceanCost(leg);
                costs.ocean.legs.push({
                    route: `${leg.loadPort} → ${leg.dischargePort}`,
                    ...legCost
                });
                costs.ocean.totalUsd += legCost.totalUsd;
                costs.ocean.totalInr += legCost.totalInr || 0;
            }
        }

        // Calculate rail costs
        if (plan.railLegs && plan.railLegs.length > 0) {
            for (const leg of plan.railLegs) {
                const legCost = await railCost(leg);
                costs.rail.legs.push({
                    route: `${leg.origin} → ${leg.destination}`,
                    ...legCost
                });
                costs.rail.totalUsd += legCost.totalUsd;
                costs.rail.totalInr += legCost.totalInr || 0;
            }
        }

        // Calculate port handling costs
        if (plan.ports && plan.ports.length > 0) {
            for (const port of plan.ports) {
                const portCost = await portHandlingCost(port.code, port.quantity);
                costs.port.operations.push({
                    port: port.code,
                    ...portCost
                });
                costs.port.totalUsd += portCost.totalUsd;
                costs.port.totalInr += portCost.totalInr || 0;
            }
        }

        // Calculate totals
        costs.total.totalUsd = costs.ocean.totalUsd + costs.rail.totalUsd + costs.port.totalUsd;
        costs.total.totalInr = costs.ocean.totalInr + costs.rail.totalInr + costs.port.totalInr;

        return costs;
    } catch (error) {
        console.error('Total cost computation error:', error);
        throw error;
    }
}

module.exports = {
    oceanCost,
    railCost,
    portHandlingCost,
    computeTotalCost,
    // Export ocean freight estimate for direct use
    oceanFreightEstimate
};
