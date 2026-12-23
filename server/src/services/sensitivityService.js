/**
 * Sensitivity Analysis Service
 * 
 * Provides scenario generation, execution, cost delta computation,
 * and report generation for what-if analysis.
 * 
 * Features:
 * - Two-phase execution (fast estimate → full optimization for top-K)
 * - Redis caching with in-memory fallback
 * - WebSocket progress updates
 * - Pluggable optimizer adapter
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const ScenarioSet = require('../models/ScenarioSet');
const Scenario = require('../models/Scenario');
const SensitivityReport = require('../models/SensitivityReport');
const logger = require('../config/logger');
const optimizerAdapter = require('./optimizerAdapter');
const { emitProgress } = require('./socketServer');

const DEFAULT_MAX_SCENARIOS = 200;
const DEFAULT_CONCURRENCY = 4;
const CACHE_TTL_SEC = parseInt(process.env.SENSITIVITY_CACHE_TTL_SEC || '600', 10);

// Load seed data for fallback
const SEED_DIR = path.join(__dirname, '..', 'seed-data');

// Redis client (optional)
let redisClient = null;
const useRedis = !!process.env.REDIS_URL;

if (useRedis) {
    try {
        const Redis = require('ioredis');
        redisClient = new Redis(process.env.REDIS_URL);
        redisClient.ping().then(() => {
            logger.info('[sensitivityService] Redis connected');
        }).catch((e) => {
            logger.warn(`[sensitivityService] Redis ping failed: ${e.message}`);
            redisClient = null;
        });
    } catch (e) {
        logger.warn(`[sensitivityService] ioredis not available: ${e.message}`);
        redisClient = null;
    }
}

// In-memory cache fallback
const inMemoryCache = new Map();

/**
 * Cache helpers
 */
async function cacheGet(key) {
    if (redisClient) {
        try {
            const v = await redisClient.get(key);
            return v ? JSON.parse(v) : null;
        } catch (e) {
            logger.warn(`[cache] Redis get failed: ${e.message}`);
        }
    }

    const item = inMemoryCache.get(key);
    if (!item) return null;
    if (item.expiresAt && item.expiresAt < Date.now()) {
        inMemoryCache.delete(key);
        return null;
    }
    return item.value;
}

async function cacheSet(key, value, ttlSec = CACHE_TTL_SEC) {
    if (redisClient) {
        try {
            await redisClient.set(key, JSON.stringify(value), 'EX', ttlSec);
            return;
        } catch (e) {
            logger.warn(`[cache] Redis set failed: ${e.message}`);
        }
    }

    inMemoryCache.set(key, {
        value,
        expiresAt: Date.now() + ttlSec * 1000
    });
}

function scenarioCacheKey(scenarioId) {
    return `sensitivity:scenario:${scenarioId}`;
}

/**
 * Simple concurrency limiter
 */
function createLimiter(concurrency = 4) {
    const queue = [];
    let active = 0;

    const next = async () => {
        if (queue.length === 0 || active >= concurrency) return;
        active++;
        const { fn, resolve, reject } = queue.shift();
        try {
            const result = await fn();
            resolve(result);
        } catch (e) {
            reject(e);
        } finally {
            active--;
            next();
        }
    };

    return (fn) => new Promise((resolve, reject) => {
        queue.push({ fn, resolve, reject });
        next();
    });
}

/**
 * Expand parameter sweeps into concrete scenario combinations
 * Supports 'range' and 'list' types with automatic capping
 */
function expandSweeps(paramSweeps = [], maxScenarios = DEFAULT_MAX_SCENARIOS) {
    // Build value arrays for each parameter
    const arrays = paramSweeps.map((ps) => {
        if (ps.type === 'list' && Array.isArray(ps.values)) {
            return { name: ps.paramName, values: ps.values.slice() };
        } else if (ps.type === 'range') {
            const min = Number(ps.min);
            const max = Number(ps.max);
            const step = Number(ps.step) || 1;

            if (isNaN(min) || isNaN(max)) {
                return { name: ps.paramName, values: [] };
            }

            const values = [];
            if (step === 0) {
                values.push(min);
            } else if (min <= max) {
                for (let v = min; v <= max + 1e-9; v += step) {
                    values.push(Number(v.toFixed(6)));
                }
            } else {
                for (let v = min; v >= max - 1e-9; v -= Math.abs(step)) {
                    values.push(Number(v.toFixed(6)));
                }
            }
            return { name: ps.paramName, values };
        }
        return { name: ps.paramName, values: Array.isArray(ps.values) ? ps.values : [] };
    });

    // Cartesian product
    let combos = [];

    function recurse(i, acc) {
        if (i === arrays.length) {
            combos.push({ ...acc });
            return;
        }
        const a = arrays[i];
        if (!a.values || a.values.length === 0) {
            recurse(i + 1, acc);
            return;
        }
        for (const v of a.values) {
            acc[a.name] = v;
            recurse(i + 1, acc);
        }
    }

    recurse(0, {});

    // Cap scenarios with stratified sampling
    if (combos.length > maxScenarios) {
        const step = Math.ceil(combos.length / maxScenarios);
        const sampled = [];
        for (let i = 0; i < combos.length && sampled.length < maxScenarios; i += step) {
            sampled.push(combos[i]);
        }
        combos = sampled;
        logger.info(`Capped scenarios from ${combos.length * step} to ${combos.length}`);
    }

    return combos;
}

/**
 * Generate scenarios from sweep configuration
 */
async function generateScenariosFromSweep({
    setId,
    name,
    description,
    basePlanSnapshot,
    baseCostBreakdown,
    paramSweeps,
    maxScenarios = DEFAULT_MAX_SCENARIOS,
    createdBy = 'system'
}) {
    const finalSetId = setId || `SET-${uuidv4().slice(0, 8)}`;

    // Create ScenarioSet
    const setDoc = new ScenarioSet({
        setId: finalSetId,
        name: name || `Sweep ${new Date().toISOString()}`,
        description: description || 'Auto-generated from sweep',
        basePlanSnapshot,
        baseCostBreakdown,
        paramSweeps,
        maxScenarios,
        createdBy,
        status: 'PENDING'
    });

    await setDoc.save();

    // Expand sweeps into combinations
    const combos = expandSweeps(paramSweeps, maxScenarios);
    const scenarioDocs = [];

    for (let i = 0; i < combos.length; i++) {
        const params = combos[i];
        const scenarioId = `SCN-${uuidv4().slice(0, 8)}`;
        const scenName = `Scenario ${i + 1}: ${Object.entries(params).map(([k, v]) => `${k}:${v}`).join(', ')}`;

        const sdoc = new Scenario({
            scenarioId,
            setId: finalSetId,
            name: scenName,
            params: {
                ETA_shift_hours: params.ETA_shift_hours || 0,
                rake_delta: params.rake_delta || 0,
                demurrageMultiplier: params.demurrageMultiplier || 1.0,
                bunkerUsdShift: params.bunkerUsdShift || 0,
                portHandlingMultiplier: params.portHandlingMultiplier || 1.0,
                storageDaysDelta: params.storageDaysDelta || 0
            },
            status: 'PENDING',
            planSnapshot: basePlanSnapshot
        });

        await sdoc.save();
        scenarioDocs.push(sdoc);
        setDoc.scenarios.push(sdoc._id);
    }

    setDoc.progress = { total: scenarioDocs.length, completed: 0, failed: 0 };
    await setDoc.save();

    logger.info(`Generated ${scenarioDocs.length} scenarios for set ${finalSetId}`);
    return { set: setDoc, scenarios: scenarioDocs };
}

/**
 * Mock optimizer - uses optimizer adapter (falls back to mock if no real optimizer)
 */
function mockOptimizer(baseCostBreakdown, params = {}) {
    return optimizerAdapter.mockOptimizerCompute(baseCostBreakdown, params);
}

/**
 * Compute cost delta waterfall between base and scenario
 */
function computeCostDelta(baseBreakdown = {}, scenarioBreakdown = {}) {
    const steps = [];
    const baseComps = baseBreakdown.components || {};
    const scComps = scenarioBreakdown.components || {};

    // Base total step
    steps.push({
        step: 'Base total',
        base: baseBreakdown.totalCostInr || 0,
        scenario: null,
        delta: 0
    });

    // Component deltas
    const componentNames = {
        oceanFreightInr: 'Ocean Freight',
        portHandlingInr: 'Port Handling',
        railwayFreightInr: 'Railway Freight',
        demurrageInr: 'Demurrage',
        storageInr: 'Storage',
        otherInr: 'Other'
    };

    for (const [key, label] of Object.entries(componentNames)) {
        const baseVal = baseComps[key] || 0;
        const scVal = scComps[key] || 0;
        const delta = scVal - baseVal;

        if (baseVal > 0 || scVal > 0) {
            steps.push({
                step: label,
                base: baseVal,
                scenario: scVal,
                delta,
                explanation: delta > 0 ? `Increased by ₹${Math.abs(delta).toLocaleString()}` :
                    delta < 0 ? `Decreased by ₹${Math.abs(delta).toLocaleString()}` : 'No change'
            });
        }
    }

    // Scenario total
    const totalDelta = (scenarioBreakdown.totalCostInr || 0) - (baseBreakdown.totalCostInr || 0);
    steps.push({
        step: 'Scenario total',
        base: null,
        scenario: scenarioBreakdown.totalCostInr || 0,
        delta: totalDelta
    });

    return steps;
}

/**
 * Run a single scenario with caching and optimizer adapter
 */
async function runScenario(scenarioDoc, baseCostBreakdown, opts = {}) {
    const start = Date.now();
    const mode = opts.mode || 'full';
    const useRealOptimizer = opts.useRealOptimizer !== false;

    scenarioDoc.status = 'RUNNING';
    await scenarioDoc.save();

    try {
        // Check cache first
        const cacheKey = scenarioCacheKey(scenarioDoc.scenarioId);
        const cached = await cacheGet(cacheKey);

        if (cached && !opts.forceRefresh) {
            scenarioDoc.planSnapshot = cached.planSnapshot;
            scenarioDoc.costBreakdown = cached.costBreakdown;
            scenarioDoc.waterfall = cached.waterfall;
            scenarioDoc.deltaVsBase = cached.deltaVsBase;
            scenarioDoc.runTimeMs = Date.now() - start;
            scenarioDoc.status = 'COMPLETE';
            scenarioDoc.updatedAt = new Date();
            await scenarioDoc.save();

            return { ok: true, scenario: scenarioDoc, cached: true };
        }

        // Apply params to plan snapshot
        const plan = JSON.parse(JSON.stringify(scenarioDoc.planSnapshot || {}));
        const p = scenarioDoc.params || {};

        // Shift ETAs
        if (p.ETA_shift_hours && plan.vesselCalls) {
            for (const vc of plan.vesselCalls) {
                if (vc.eta) {
                    const dt = new Date(vc.eta);
                    dt.setHours(dt.getHours() + p.ETA_shift_hours);
                    vc.eta = dt.toISOString();
                }
            }
        }

        // Store rake delta in plan metadata
        plan.simulatedRakeDelta = p.rake_delta || 0;

        // Run optimizer using adapter
        let optimizerResult;
        if (useRealOptimizer) {
            optimizerResult = await optimizerAdapter.runOptimizer(plan, {
                overrides: p,
                mode,
                baseCostBreakdown,
                timeoutMs: opts.timeoutMs || 60000
            });
        } else {
            optimizerResult = mockOptimizer(baseCostBreakdown, p);
        }

        // Compute waterfall
        const waterfall = computeCostDelta(baseCostBreakdown, optimizerResult);
        const deltaVsBase = optimizerResult.totalCostInr - baseCostBreakdown.totalCostInr;

        // Update scenario
        scenarioDoc.planSnapshot = plan;
        scenarioDoc.costBreakdown = optimizerResult;
        scenarioDoc.waterfall = waterfall;
        scenarioDoc.deltaVsBase = deltaVsBase;
        scenarioDoc.runTimeMs = Date.now() - start;
        scenarioDoc.status = 'COMPLETE';
        scenarioDoc.updatedAt = new Date();
        await scenarioDoc.save();

        // Cache the result
        await cacheSet(cacheKey, {
            planSnapshot: plan,
            costBreakdown: optimizerResult,
            waterfall,
            deltaVsBase
        });

        // Emit progress via WebSocket
        emitProgress(scenarioDoc.setId, {
            type: 'scenario:complete',
            scenarioId: scenarioDoc.scenarioId,
            cost: optimizerResult.totalCostInr,
            delta: deltaVsBase
        });

        return { ok: true, scenario: scenarioDoc, cached: false };
    } catch (err) {
        scenarioDoc.status = 'FAILED';
        scenarioDoc.errorMessage = err.message || String(err);
        scenarioDoc.updatedAt = new Date();
        await scenarioDoc.save();

        // Emit failure
        emitProgress(scenarioDoc.setId, {
            type: 'scenario:failed',
            scenarioId: scenarioDoc.scenarioId,
            error: err.message
        });

        logger.error(`Scenario ${scenarioDoc.scenarioId} failed:`, err);
        return { ok: false, error: err.message };
    }
}

/**
 * Run all scenarios in a set with two-phase execution and concurrency control
 */
async function runScenarioSet(setId, opts = {}) {
    const concurrency = opts.concurrency || DEFAULT_CONCURRENCY;
    const fastMode = opts.fastMode !== false;
    const topKForFullRun = opts.topKForFullRun || 10;
    const useRealOptimizer = opts.useRealOptimizer !== false;

    const setDoc = await ScenarioSet.findOne({ setId }).exec();
    if (!setDoc) throw new Error(`ScenarioSet not found: ${setId}`);

    setDoc.status = 'RUNNING';
    await setDoc.save();

    // Get base cost breakdown
    let baseCostBreakdown = opts.baseCostBreakdown || setDoc.baseCostBreakdown;

    if (!baseCostBreakdown) {
        try {
            const seedPath = path.join(SEED_DIR, 'baseCostBreakdown.json');
            if (fs.existsSync(seedPath)) {
                baseCostBreakdown = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            }
        } catch (e) {
            logger.warn('Could not load seed baseCostBreakdown:', e.message);
        }
    }

    if (!baseCostBreakdown) {
        setDoc.status = 'FAILED';
        setDoc.notes = 'Missing baseCostBreakdown';
        await setDoc.save();
        throw new Error('No base cost breakdown available');
    }

    // Load scenarios
    const scenarioDocs = await Scenario.find({ setId: setDoc.setId }).exec();

    emitProgress(setId, {
        type: 'started',
        total: scenarioDocs.length,
        fastMode,
        topKForFullRun
    });

    // PHASE A: Fast estimate for all scenarios (if fastMode enabled and enough scenarios)
    if (fastMode && scenarioDocs.length > topKForFullRun) {
        logger.info(`[${setId}] Phase A: Running fast estimates for ${scenarioDocs.length} scenarios`);

        emitProgress(setId, {
            type: 'phaseA:started',
            total: scenarioDocs.length
        });

        const limitPhaseA = createLimiter(concurrency);
        const phaseATasks = scenarioDocs.map(sdoc =>
            limitPhaseA(async () => {
                const result = await runScenario(sdoc, baseCostBreakdown, {
                    mode: 'fast',
                    useRealOptimizer,
                    timeoutMs: 10000
                });

                emitProgress(setId, {
                    type: 'phaseA:item_done',
                    scenarioId: sdoc.scenarioId,
                    cost: result.ok ? result.scenario.costBreakdown?.totalCostInr : null,
                    status: result.ok ? 'complete' : 'failed'
                });

                return result;
            })
        );

        const phaseAResults = await Promise.allSettled(phaseATasks);

        // Select top-K scenarios by absolute delta
        const scored = [];
        for (const r of phaseAResults) {
            if (r.status === 'fulfilled' && r.value?.ok) {
                const scenario = r.value.scenario;
                scored.push({
                    scenarioId: scenario.scenarioId,
                    cost: scenario.costBreakdown?.totalCostInr || 0,
                    delta: scenario.deltaVsBase || 0
                });
            }
        }

        // Sort by absolute delta (most interesting scenarios)
        const topScenarios = scored
            .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
            .slice(0, topKForFullRun);

        const topScenarioIds = new Set(topScenarios.map(s => s.scenarioId));

        // PHASE B: Full optimization for top-K
        const scenariosForFullRun = scenarioDocs.filter(s => topScenarioIds.has(s.scenarioId));

        logger.info(`[${setId}] Phase B: Running full optimization for top ${scenariosForFullRun.length} scenarios`);

        emitProgress(setId, {
            type: 'phaseB:started',
            selectedCount: scenariosForFullRun.length,
            topScenarios: topScenarios.map(s => ({ scenarioId: s.scenarioId, delta: s.delta }))
        });

        const limitPhaseB = createLimiter(Math.min(concurrency, 4));
        const phaseBTasks = scenariosForFullRun.map(sdoc =>
            limitPhaseB(async () => {
                const result = await runScenario(sdoc, baseCostBreakdown, {
                    mode: 'full',
                    useRealOptimizer,
                    timeoutMs: 120000,
                    forceRefresh: true // Ignore cache for full run
                });

                emitProgress(setId, {
                    type: 'phaseB:item_done',
                    scenarioId: sdoc.scenarioId,
                    cost: result.ok ? result.scenario.costBreakdown?.totalCostInr : null,
                    status: result.ok ? 'complete' : 'failed'
                });

                return result;
            })
        );

        await Promise.allSettled(phaseBTasks);
    } else {
        // Single phase: run all scenarios with full optimization
        logger.info(`[${setId}] Single phase: Running full optimization for ${scenarioDocs.length} scenarios`);

        const limit = createLimiter(concurrency);
        const tasks = scenarioDocs.map(sdoc =>
            limit(() => runScenario(sdoc, baseCostBreakdown, {
                mode: 'full',
                useRealOptimizer,
                timeoutMs: 120000
            }))
        );

        await Promise.allSettled(tasks);
    }

    // Update final status
    const finalScenarios = await Scenario.find({ setId: setDoc.setId }).exec();
    const completed = finalScenarios.filter(s => s.status === 'COMPLETE').length;
    const failed = finalScenarios.filter(s => s.status === 'FAILED').length;

    setDoc.progress = { total: finalScenarios.length, completed, failed };
    setDoc.status = completed > 0 ? 'COMPLETE' : 'FAILED';
    setDoc.completedAt = new Date();

    // Compute summary
    const completedScenarios = finalScenarios
        .filter(s => s.status === 'COMPLETE')
        .sort((a, b) => (a.deltaVsBase || 0) - (b.deltaVsBase || 0));

    if (completedScenarios.length > 0) {
        setDoc.resultSummary = {
            bestScenario: completedScenarios[0].scenarioId,
            worstScenario: completedScenarios[completedScenarios.length - 1].scenarioId,
            avgCostDelta: completedScenarios.reduce((s, sc) => s + (sc.deltaVsBase || 0), 0) / completedScenarios.length,
            topDrivers: []
        };
    }

    await setDoc.save();

    emitProgress(setId, {
        type: 'complete',
        completed,
        failed,
        total: finalScenarios.length
    });

    logger.info(`ScenarioSet ${setId} completed: ${completed}/${finalScenarios.length} successful`);
    return { ok: completed > 0, completed, failed, total: finalScenarios.length };
}

/**
 * Summarize scenario set results
 */
async function summarizeScenarioSet(setId) {
    const scenarios = await Scenario.find({ setId, status: 'COMPLETE' }).exec();

    if (scenarios.length === 0) {
        return { scenarios: [], topDrivers: [], summary: null };
    }

    // Sort by delta
    const sorted = [...scenarios].sort((a, b) => (a.deltaVsBase || 0) - (b.deltaVsBase || 0));

    // Top drivers analysis
    const driverImpact = {};
    for (const sc of scenarios) {
        for (const [param, value] of Object.entries(sc.params || {})) {
            if (!driverImpact[param]) driverImpact[param] = [];
            driverImpact[param].push({ value, delta: sc.deltaVsBase || 0 });
        }
    }

    const topDrivers = Object.entries(driverImpact).map(([param, impacts]) => {
        const avgImpact = impacts.reduce((s, i) => s + Math.abs(i.delta), 0) / impacts.length;
        return { param, avgImpact, sampleCount: impacts.length };
    }).sort((a, b) => b.avgImpact - a.avgImpact).slice(0, 5);

    return {
        scenarios: sorted,
        topDrivers,
        summary: {
            total: scenarios.length,
            bestDelta: sorted[0]?.deltaVsBase || 0,
            worstDelta: sorted[sorted.length - 1]?.deltaVsBase || 0,
            avgDelta: scenarios.reduce((s, sc) => s + (sc.deltaVsBase || 0), 0) / scenarios.length
        }
    };
}

/**
 * Export scenario set to CSV
 */
async function exportScenarioSetCSV(setId) {
    const setDoc = await ScenarioSet.findOne({ setId }).exec();
    if (!setDoc) throw new Error('ScenarioSet not found');

    const scenarios = await Scenario.find({ setId }).exec();

    // Build CSV
    const headers = [
        'scenarioId', 'name', 'status', 'ETA_shift_hours', 'rake_delta',
        'demurrageMultiplier', 'bunkerUsdShift', 'portHandlingMultiplier',
        'totalCostInr', 'deltaVsBase', 'oceanFreightInr', 'portHandlingInr',
        'railwayFreightInr', 'demurrageInr', 'storageInr', 'runTimeMs'
    ];

    const rows = scenarios.map(s => [
        s.scenarioId,
        `"${s.name}"`,
        s.status,
        s.params?.ETA_shift_hours || 0,
        s.params?.rake_delta || 0,
        s.params?.demurrageMultiplier || 1,
        s.params?.bunkerUsdShift || 0,
        s.params?.portHandlingMultiplier || 1,
        s.costBreakdown?.totalCostInr || '',
        s.deltaVsBase || '',
        s.costBreakdown?.components?.oceanFreightInr || '',
        s.costBreakdown?.components?.portHandlingInr || '',
        s.costBreakdown?.components?.railwayFreightInr || '',
        s.costBreakdown?.components?.demurrageInr || '',
        s.costBreakdown?.components?.storageInr || '',
        s.runTimeMs || ''
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    const fileName = `sensitivity_${setId}_${Date.now()}.csv`;
    const outPath = path.join(os.tmpdir(), fileName);
    fs.writeFileSync(outPath, csv, 'utf8');

    // Save report record
    const report = new SensitivityReport({
        reportId: `RPT-${uuidv4().slice(0, 8)}`,
        setId,
        reportType: 'CSV',
        csvPath: outPath
    });
    await report.save();

    return { ok: true, path: outPath, reportId: report.reportId };
}

/**
 * Get scenario set status
 */
async function getScenarioSetStatus(setId) {
    const setDoc = await ScenarioSet.findOne({ setId }).exec();
    if (!setDoc) return null;

    const scenarios = await Scenario.find({ setId }).exec();
    const completed = scenarios.filter(s => s.status === 'COMPLETE').length;
    const failed = scenarios.filter(s => s.status === 'FAILED').length;
    const running = scenarios.filter(s => s.status === 'RUNNING').length;

    return {
        setId: setDoc.setId,
        name: setDoc.name,
        status: setDoc.status,
        progress: {
            total: scenarios.length,
            completed,
            failed,
            running,
            pending: scenarios.length - completed - failed - running
        },
        createdAt: setDoc.createdAt,
        completedAt: setDoc.completedAt
    };
}

/**
 * Get cached scenario result
 */
async function getCachedScenarioResult(scenarioId) {
    const key = scenarioCacheKey(scenarioId);
    return await cacheGet(key);
}

/**
 * Clear cache for a scenario
 */
async function clearScenarioCache(scenarioId) {
    const key = scenarioCacheKey(scenarioId);
    if (redisClient) {
        try {
            await redisClient.del(key);
        } catch (e) {
            logger.warn(`[cache] Redis del failed: ${e.message}`);
        }
    } else {
        inMemoryCache.delete(key);
    }
}

module.exports = {
    expandSweeps,
    generateScenariosFromSweep,
    runScenario,
    runScenarioSet,
    computeCostDelta,
    summarizeScenarioSet,
    exportScenarioSetCSV,
    getScenarioSetStatus,
    getCachedScenarioResult,
    clearScenarioCache,
    mockOptimizer
};
