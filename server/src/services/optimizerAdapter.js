/**
 * Optimizer Adapter
 * 
 * Configurable adapter that calls the real optimizer or falls back to mock.
 * Supports multiple optimizer signatures and normalizes output.
 */

const path = require('path');
const logger = require('../config/logger');

// Configuration from environment
const OPTIMIZER_MODULE_PATH = process.env.OPTIMIZER_MODULE_PATH || '';
const OPTIMIZER_FUNCTION = process.env.OPTIMIZER_FUNCTION || 'run';
const OPTIMIZER_TIMEOUT_MS = Number(process.env.OPTIMIZER_TIMEOUT_MS || 120000);

let realOptimizer = null;

// Try to load real optimizer
if (OPTIMIZER_MODULE_PATH) {
    try {
        const resolved = require.resolve(path.join(process.cwd(), OPTIMIZER_MODULE_PATH));
        realOptimizer = require(resolved);
        logger.info(`[optimizerAdapter] Loaded optimizer module from ${resolved}`);
    } catch (e) {
        logger.warn(`[optimizerAdapter] Could not load optimizer at ${OPTIMIZER_MODULE_PATH}: ${e.message}`);
        realOptimizer = null;
    }
}

/**
 * Call real optimizer with multiple signature attempts
 */
async function callRealOptimizer(fn, planSnapshot, options = {}) {
    if (!fn) throw new Error('No optimizer function provided');

    const overrides = options.overrides || {};
    const mode = options.mode || 'full';
    const baseCostBreakdown = options.baseCostBreakdown || null;

    // Try different call signatures
    const attempts = [
        // Signature 1: fn(planSnapshot, {overrides, mode, timeoutMs, baseCostBreakdown})
        () => fn(planSnapshot, { overrides, mode, timeoutMs: OPTIMIZER_TIMEOUT_MS, baseCostBreakdown }),
        // Signature 2: fn(planSnapshot, overrides)
        () => fn(planSnapshot, overrides),
        // Signature 3: fn({plan, overrides, mode})
        () => fn({ plan: planSnapshot, overrides, mode, baseCostBreakdown }),
        // Signature 4: fn({planSnapshot, overrides, mode})
        () => fn({ planSnapshot, overrides, mode, baseCostBreakdown })
    ];

    for (const attempt of attempts) {
        try {
            const res = await Promise.resolve(attempt());
            if (res && res.components) return res;
        } catch (e) {
            // Continue to next signature
        }
    }

    throw new Error('Real optimizer returned unexpected shape or threw');
}

/**
 * Fallback deterministic mock optimizer
 */
function mockOptimizerCompute(baseCostBreakdown, params = {}) {
    const base = JSON.parse(JSON.stringify(baseCostBreakdown || {}));
    const comps = { ...base.components };

    const etaShift = Number(params.ETA_shift_hours || 0);
    const rakeDelta = Number(params.rake_delta || 0);
    const demurrageMultiplier = Number(params.demurrageMultiplier || 1.0);
    const bunkerShift = Number(params.bunkerUsdShift || 0);
    const portHandlingMultiplier = Number(params.portHandlingMultiplier || 1.0);
    const storageDelta = Number(params.storageDaysDelta || 0);

    // Ocean freight: affected by bunker price
    const oceanBase = comps.oceanFreightInr || 0;
    const oceanDelta = Math.round(oceanBase * (bunkerShift / 1000) * 0.12);
    comps.oceanFreightInr = oceanBase + oceanDelta;

    // Port handling: scaled by multiplier
    comps.portHandlingInr = Math.round((comps.portHandlingInr || 0) * portHandlingMultiplier);

    // Railway: affected by rake availability
    const railBase = comps.railwayFreightInr || 0;
    const railDelta = Math.round(railBase * (-rakeDelta * 0.05));
    comps.railwayFreightInr = railBase + railDelta;

    // Demurrage: sensitive to ETA shift and rake shortage
    const demBase = comps.demurrageInr || 0;
    const demFromEta = Math.round(demBase * (etaShift / 24) * 0.08);
    const demFromRake = Math.round(demBase * (Math.max(0, -rakeDelta) * 0.20));
    comps.demurrageInr = Math.round((demBase + demFromEta + demFromRake) * demurrageMultiplier);

    // Storage: affected by ETA and storage days delta
    const storageBase = comps.storageInr || 0;
    comps.storageInr = Math.max(0, Math.round(
        storageBase + storageBase * (etaShift / 24) * 0.03 + storageDelta * 50000
    ));

    // Calculate total
    const total = Object.values(comps).reduce((sum, v) => sum + (v || 0), 0);

    // Per-vessel adjustments
    const perVessel = (base.perVessel || []).map(v => {
        const share = (v.totalInr || 0) / (base.totalCostInr || 1);
        const ocean = Math.round(v.oceanFreightInr + oceanDelta * share);
        const port = Math.round(v.portHandlingInr * portHandlingMultiplier);
        const rail = Math.round(v.railwayFreightInr + railDelta * share);
        const dem = Math.round(v.demurrageInr + demFromEta * share + demFromRake * share);
        const storage = Math.round(v.storageInr + (comps.storageInr - storageBase) * share);
        const totalV = ocean + port + rail + dem + storage + (v.otherInr || 0);

        return {
            vesselId: v.vesselId,
            oceanFreightInr: ocean,
            portHandlingInr: port,
            railwayFreightInr: rail,
            demurrageInr: dem,
            storageInr: storage,
            totalInr: totalV
        };
    });

    return {
        totalCostInr: Math.round(total),
        components: comps,
        perVessel
    };
}

/**
 * Main entry point - runs optimizer (real or mock)
 */
async function runOptimizer(planSnapshot, options = {}) {
    if (realOptimizer) {
        const fn = realOptimizer[OPTIMIZER_FUNCTION] || realOptimizer;

        if (!fn || typeof fn !== 'function') {
            logger.warn('[optimizerAdapter] Optimizer module loaded but function not found. Falling back to mock.');
            return mockOptimizerCompute(options.baseCostBreakdown || {}, options.overrides || {});
        }

        try {
            const res = await callRealOptimizer(fn, planSnapshot, options);

            // Normalize result
            return {
                totalCostInr: Number(res.totalCostInr || res.total || 0),
                components: res.components || res.costComponents || {},
                perVessel: res.perVessel || res.vesselBreakdown || []
            };
        } catch (e) {
            logger.warn(`[optimizerAdapter] Real optimizer call failed, falling back to mock: ${e.message}`);
            return mockOptimizerCompute(options.baseCostBreakdown || {}, options.overrides || {});
        }
    }

    // Fallback to mock
    return mockOptimizerCompute(options.baseCostBreakdown || {}, options.overrides || {});
}

/**
 * Check if real optimizer is available
 */
function isRealOptimizerAvailable() {
    return realOptimizer !== null;
}

module.exports = {
    runOptimizer,
    mockOptimizerCompute,
    isRealOptimizerAvailable
};
