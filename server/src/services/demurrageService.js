/**
 * Demurrage & Detention Calculation Service
 * 
 * Handles all demurrage and detention cost calculations
 * Integrates with AI predictions for delay estimation
 */

const DemurrageRate = require('../models/DemurrageRate');
const CostRunDemurrage = require('../models/CostRunDemurrage');
const WeatherDelay = require('../models/WeatherDelay');
const FxRate = require('../models/FxRate');
const aiService = require('./aiService');

// In-memory cache for repeated calculations (TTL: 5 minutes)
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

/**
 * Calculate excess hours beyond laytime
 * @param {Object} params
 * @returns {Object} Breakdown of hours
 */
function calculateExcessHours({
    arrival,
    berthStart,
    cargoTons,
    dischargeRateTpd,
    laytimeHours,
    weatherDelayHours = 0
}) {
    // Validate inputs
    if (!arrival || !berthStart) {
        throw new Error('arrival and berthStart are required');
    }

    const arrivalDate = new Date(arrival);
    const berthStartDate = new Date(berthStart);

    // Calculate waiting hours (pre-berthing)
    let waitingHours = (berthStartDate - arrivalDate) / (1000 * 60 * 60);

    // If berthStart is earlier than arrival, log warning and set to 0
    if (waitingHours < 0) {
        console.warn('Warning: berthStart is earlier than arrival. Setting waitingHours to 0.');
        waitingHours = 0;
    }

    // Calculate unloading hours
    let unloadingHours = 0;
    if (cargoTons && dischargeRateTpd && dischargeRateTpd > 0) {
        unloadingHours = (cargoTons / dischargeRateTpd) * 24;
    } else if (cargoTons) {
        // Fallback to conservative 10,000 TPD
        console.warn('Warning: dischargeRateTpd missing or zero. Using fallback 10,000 TPD.');
        unloadingHours = (cargoTons / 10000) * 24;
    }

    // Total hours including weather delays
    const totalHours = waitingHours + unloadingHours + weatherDelayHours;

    // Excess hours beyond laytime
    const excessHours = Math.max(0, totalHours - (laytimeHours || 0));

    return {
        waitingHours: Math.round(waitingHours * 100) / 100,
        unloadingHours: Math.round(unloadingHours * 100) / 100,
        weatherDelayHours: Math.round(weatherDelayHours * 100) / 100,
        totalHours: Math.round(totalHours * 100) / 100,
        excessHours: Math.round(excessHours * 100) / 100
    };
}

/**
 * Compute demurrage cost from excess hours
 * @param {Object} params
 * @returns {Object} Cost breakdown
 */
function computeDemurrageCost({ excessHours, demurrageRateUsdPerDay }) {
    if (!demurrageRateUsdPerDay || demurrageRateUsdPerDay <= 0) {
        throw new Error('demurrageRateUsdPerDay is required and must be positive');
    }

    const demurrageDays = excessHours / 24;
    const demurrageUsd = demurrageDays * demurrageRateUsdPerDay;

    return {
        demurrageDays: Math.round(demurrageDays * 1000) / 1000,
        demurrageUsd: Math.round(demurrageUsd * 100) / 100
    };
}

/**
 * Compute detention cost for cargo storage beyond free days
 * @param {Object} params
 * @returns {Object} Detention cost
 */
function computeDetentionCost({
    cargoTons,
    storageDays,
    freeDays,
    detentionRatePerTonPerDay
}) {
    if (!detentionRatePerTonPerDay || detentionRatePerTonPerDay <= 0) {
        return {
            detentionDays: 0,
            detentionUsd: 0
        };
    }

    const detentionDays = Math.max(0, storageDays - freeDays);
    const detentionUsd = cargoTons * detentionDays * detentionRatePerTonPerDay;

    return {
        detentionDays: Math.round(detentionDays * 100) / 100,
        detentionUsd: Math.round(detentionUsd * 100) / 100
    };
}

/**
 * Get FX rate for USD to INR conversion
 * @param {Date} useDate
 * @returns {Promise<number>} FX rate
 */
async function getFxRate(useDate = new Date()) {
    try {
        const fxRate = await FxRate.findOne({
            base: 'USD',
            target: 'INR',
            date: { $lte: useDate }
        }).sort({ date: -1 });

        return fxRate ? fxRate.rate : 83.0; // Fallback rate
    } catch (error) {
        console.warn('FX rate lookup failed, using fallback:', error.message);
        return 83.0;
    }
}

/**
 * Main demurrage estimation function
 * @param {Object} params - Estimation parameters
 * @returns {Promise<Object>} Demurrage estimate with breakdown
 */
async function estimateDemurrage(params) {
    const {
        portCode,
        vesselId,
        arrival,
        berthStart,
        cargoTons,
        dischargeRateTpd,
        laytimeHours,
        demurrageRateUsdPerDay,
        useDate = new Date(),
        includeWeatherDowntime = false,
        aiPrediction,
        storageDays = 0
    } = params;

    // Validate required inputs
    if (!portCode || !arrival || !berthStart || !cargoTons) {
        throw new Error('portCode, arrival, berthStart, and cargoTons are required');
    }

    // Check cache
    const cacheKey = JSON.stringify(params);
    const cached = cache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        return { ...cached.data, cached: true };
    }

    const warnings = [];
    let aiPredictionUsed = false;
    let aiImpactUsd = 0;

    try {
        // Load demurrage rate for port
        const demurrageRate = await DemurrageRate.getActiveRate(portCode, useDate);

        if (!demurrageRate) {
            throw new Error(`No demurrage rate found for port ${portCode}`);
        }

        // Determine laytime hours
        let finalLaytimeHours = laytimeHours || demurrageRate.laytimeHoursDefault;
        if (!laytimeHours) {
            warnings.push(`Using default laytime: ${finalLaytimeHours} hours`);
        }

        // Determine discharge rate
        let finalDischargeRateTpd = dischargeRateTpd || demurrageRate.dischargeRateTpd || 10000;
        if (!dischargeRateTpd) {
            warnings.push(`Using fallback discharge rate: ${finalDischargeRateTpd} TPD`);
        }

        // Determine demurrage rate
        const finalDemurrageRate = demurrageRateUsdPerDay || demurrageRate.rateUsdPerDay;
        if (!demurrageRateUsdPerDay) {
            warnings.push(`Using port demurrage rate: $${finalDemurrageRate}/day`);
        }

        // Get weather delays if requested
        let weatherDelayHours = 0;
        if (includeWeatherDowntime) {
            const weatherDelays = await WeatherDelay.getDelaysInRange(
                portCode,
                new Date(arrival),
                new Date(new Date(berthStart).getTime() + 7 * 24 * 60 * 60 * 1000) // +7 days
            );
            weatherDelayHours = weatherDelays.reduce((sum, delay) => sum + delay.durationHours, 0);
            if (weatherDelayHours > 0) {
                warnings.push(`Weather delays included: ${weatherDelayHours.toFixed(1)} hours`);
            }
        }

        // Apply AI prediction if provided
        let adjustedBerthStart = new Date(berthStart);
        if (aiPrediction && aiPrediction.expectedHours > 0) {
            aiPredictionUsed = true;
            const aiDelayMs = aiPrediction.expectedHours * 60 * 60 * 1000;
            adjustedBerthStart = new Date(new Date(berthStart).getTime() + aiDelayMs);
            warnings.push(`AI prediction applied: +${aiPrediction.expectedHours} hours delay`);
        }

        // Calculate excess hours
        const hoursBreakdown = calculateExcessHours({
            arrival,
            berthStart: adjustedBerthStart,
            cargoTons,
            dischargeRateTpd: finalDischargeRateTpd,
            laytimeHours: finalLaytimeHours,
            weatherDelayHours
        });

        // Calculate demurrage cost
        const demurrageCost = computeDemurrageCost({
            excessHours: hoursBreakdown.excessHours,
            demurrageRateUsdPerDay: finalDemurrageRate
        });

        // Calculate detention cost if applicable
        const detentionCost = computeDetentionCost({
            cargoTons,
            storageDays: storageDays || 0,
            freeDays: demurrageRate.freeDays || 0,
            detentionRatePerTonPerDay: demurrageRate.detentionRatePerTonPerDay || 0
        });

        // Total costs
        const totalCostUsd = demurrageCost.demurrageUsd + detentionCost.detentionUsd;

        // Convert to INR
        const fxRate = await getFxRate(useDate);
        const totalCostInr = totalCostUsd * fxRate;
        const demurrageInr = demurrageCost.demurrageUsd * fxRate;

        // Calculate AI impact if used
        if (aiPredictionUsed && aiPrediction.expectedHours > 0) {
            // Calculate cost without AI prediction
            const baseHours = calculateExcessHours({
                arrival,
                berthStart,
                cargoTons,
                dischargeRateTpd: finalDischargeRateTpd,
                laytimeHours: finalLaytimeHours,
                weatherDelayHours
            });
            const baseCost = computeDemurrageCost({
                excessHours: baseHours.excessHours,
                demurrageRateUsdPerDay: finalDemurrageRate
            });
            aiImpactUsd = demurrageCost.demurrageUsd - baseCost.demurrageUsd;
        }

        // Build result
        const result = {
            success: true,
            portCode: portCode.toUpperCase(),
            vesselId,
            calculatedAt: new Date().toISOString(),
            inputs: {
                arrival: new Date(arrival).toISOString(),
                berthStart: new Date(berthStart).toISOString(),
                cargoTons,
                laytimeHours: finalLaytimeHours,
                demurrageRateUsdPerDay: finalDemurrageRate,
                dischargeRateTpd: finalDischargeRateTpd,
                includeWeatherDowntime,
                storageDays
            },
            breakdown: {
                ...hoursBreakdown,
                laytimeHours: finalLaytimeHours,
                ...demurrageCost,
                demurrageInr: Math.round(demurrageInr * 100) / 100,
                ...detentionCost,
                totalCostUsd: Math.round(totalCostUsd * 100) / 100,
                totalCostInr: Math.round(totalCostInr * 100) / 100,
                fxRate: Math.round(fxRate * 100) / 100
            },
            aiPredictionUsed,
            aiPrediction: aiPredictionUsed ? {
                ...aiPrediction,
                aiImpactUsd: Math.round(aiImpactUsd * 100) / 100
            } : null,
            warnings: warnings.length > 0 ? warnings : undefined,
            demurrageRate: {
                portCode: demurrageRate.portCode,
                rateUsdPerDay: demurrageRate.rateUsdPerDay,
                freeDays: demurrageRate.freeDays,
                detentionRatePerTonPerDay: demurrageRate.detentionRatePerTonPerDay
            }
        };

        // Cache result
        cache.set(cacheKey, { data: result, timestamp: Date.now() });

        // Clean old cache entries
        if (cache.size > 100) {
            const oldestKey = cache.keys().next().value;
            cache.delete(oldestKey);
        }

        return result;

    } catch (error) {
        console.error('Demurrage estimation error:', error);
        throw error;
    }
}

/**
 * Create and persist a cost run demurrage record
 * @param {Object} costRunObj - Cost run object
 * @returns {Promise<Object>} Created cost run
 */
async function createCostRunDemurrage(costRunObj) {
    try {
        const costRun = new CostRunDemurrage(costRunObj);
        await costRun.save();
        return costRun;
    } catch (error) {
        console.error('Error creating cost run demurrage:', error);
        throw error;
    }
}

/**
 * Clear cache (for testing or manual refresh)
 */
function clearCache() {
    cache.clear();
}

module.exports = {
    estimateDemurrage,
    calculateExcessHours,
    computeDemurrageCost,
    computeDetentionCost,
    createCostRunDemurrage,
    clearCache
};
