/**
 * Optimizer Orchestrator
 * High-level orchestration: two-phase optimization, dynamic input building, candidate generation
 */

const { runOptimizer } = require('./optimizerAdapter');
const CostRun = require('../../models/CostRun');
const { emitPlanEvent } = require('../../sockets/socketServer');
const logger = require('../../utils/logger');

const TOP_K_FULL = Number(process.env.TOP_K_FULL || 10);
const MAX_CANDIDATES = Number(process.env.MAX_CANDIDATES || 20);

/**
 * Main orchestration function
 * Implements two-phase optimization: fast candidate scoring → full optimization for top-K
 */
async function optimizePlan(planSnapshot, options = {}) {
    const startTime = Date.now();
    const {
        mode = 'full',
        topK = TOP_K_FULL,
        constraints = {},
        userId = 'system',
        userRole = 'PLANNER'
    } = options;

    logger.info('Starting plan optimization', { mode, topK, userId });

    try {
        // Step 1: Build dynamic inputs
        const dynamicInputs = await buildDynamicInputs(planSnapshot, options);

        // Step 2: Validate hard constraints server-side
        const validation = await validateHardConstraints(planSnapshot, constraints);
        if (!validation.valid) {
            logger.warn('Plan failed hard constraint validation', { reasons: validation.reasons });
            return {
                status: 'INFEASIBLE',
                feasibilityReasons: validation.reasons,
                candidates: [],
                bestPlan: null
            };
        }

        // Step 3: Get cost parameters
        const costParameters = await getCostParameters();

        // If mode is 'fast', just run single optimization
        if (mode === 'fast') {
            const result = await runSingleOptimization(planSnapshot, {
                constraints,
                costParameters,
                dynamicInputs,
                mode: 'fast',
                userId,
                userRole
            });

            return {
                status: result.status,
                totalCostInr: result.totalCostInr,
                components: result.components,
                perVessel: result.perVessel,
                explanations: result.explanations,
                feasibilityReasons: result.feasibilityReasons,
                runtimeMs: Date.now() - startTime
            };
        }

        // Step 4: Phase A - Generate candidates and score with fast mode
        emitProgress(planSnapshot.planId, 'Generating candidates...', 10);
        const candidates = await generateCandidates(planSnapshot, options);

        emitProgress(planSnapshot.planId, `Scoring ${candidates.length} candidates...`, 30);
        const scoredCandidates = await scoreCandidatesFast(candidates, {
            constraints,
            costParameters,
            dynamicInputs,
            userId,
            userRole
        });

        // Step 5: Phase B - Full optimization for top-K candidates
        const topCandidates = rankAndSelectTopK(scoredCandidates, topK);

        emitProgress(planSnapshot.planId, `Running full optimization for top ${topCandidates.length} candidates...`, 60);
        const fullResults = await runFullOptimizationBatch(topCandidates, {
            constraints,
            costParameters,
            dynamicInputs,
            userId,
            userRole
        });

        // Step 6: Select best plan
        const bestPlan = selectBestPlan(fullResults);

        emitProgress(planSnapshot.planId, 'Optimization complete', 100);

        const totalTime = Date.now() - startTime;
        logger.info('Plan optimization completed', {
            candidatesEvaluated: candidates.length,
            topKFullRuns: topCandidates.length,
            bestCost: bestPlan?.totalCostInr,
            runtimeMs: totalTime
        });

        return {
            status: 'OK',
            candidates: scoredCandidates,
            topKCandidates: topCandidates,
            fullResults,
            bestPlan,
            runtimeMs: totalTime
        };

    } catch (error) {
        logger.error('Plan optimization failed', { error: error.message, stack: error.stack });
        throw error;
    }
}

/**
 * Build dynamic inputs from real-time data sources
 */
async function buildDynamicInputs(planSnapshot, options = {}) {
    const dynamicInputs = {
        rakeAvailability: {},
        aiDelayPredictions: {},
        historicalPreBerthingStats: {},
        vesselPositions: {},
        portStockAges: {}
    };

    try {
        // Fetch rake availability
        dynamicInputs.rakeAvailability = await fetchRakeAvailability(planSnapshot);

        // Fetch AI delay predictions
        dynamicInputs.aiDelayPredictions = await fetchAIDelayPredictions(planSnapshot);

        // Fetch historical stats (fallback)
        dynamicInputs.historicalPreBerthingStats = await fetchHistoricalStats();

        // Fetch vessel positions (AIS)
        dynamicInputs.vesselPositions = await fetchVesselPositions(planSnapshot);

        // Fetch port stock ages
        dynamicInputs.portStockAges = await fetchPortStockAges(planSnapshot);

    } catch (error) {
        logger.warn('Failed to fetch some dynamic inputs, using defaults', { error: error.message });
    }

    return dynamicInputs;
}

/**
 * Validate hard constraints server-side
 */
async function validateHardConstraints(planSnapshot, constraints) {
    const reasons = [];

    // Check sequential discharge (Haldia must be second)
    if (constraints.haldiaSequenceRequired) {
        const vesselCalls = planSnapshot.vesselCalls || [];
        for (const vesselCall of vesselCalls) {
            const calls = vesselCall.calls || [];
            for (const call of calls) {
                if (call.portCode === 'HALDIA' && call.callOrder !== 2) {
                    reasons.push({
                        type: 'SEQUENCE_VIOLATION',
                        message: 'Haldia port must be visited second in vessel call sequence',
                        offendingItem: 'HALDIA',
                        remediation: 'Reorder vessel calls to place Haldia as second port'
                    });
                }
            }
        }
    }

    // Check max port calls
    const maxCalls = constraints.maxPortCallsPerVessel || 5;
    const vesselCalls = planSnapshot.vesselCalls || [];
    for (const vesselCall of vesselCalls) {
        const calls = vesselCall.calls || [];
        if (calls.length > maxCalls) {
            reasons.push({
                type: 'MAX_CALLS_EXCEEDED',
                message: `Vessel ${vesselCall.vesselId} has ${calls.length} calls, max allowed is ${maxCalls}`,
                offendingItem: vesselCall.vesselId,
                remediation: `Reduce port calls to ${maxCalls} or less`
            });
        }
    }

    return {
        valid: reasons.length === 0,
        reasons
    };
}

/**
 * Generate candidate plan variations
 */
async function generateCandidates(planSnapshot, options = {}) {
    const candidates = [];

    // Candidate 0: Original plan
    candidates.push({
        id: 'ORIGINAL',
        type: 'ORIGINAL',
        description: 'Original plan',
        planSnapshot: planSnapshot
    });

    // Candidate 1-2: WAIT variations
    candidates.push({
        id: 'WAIT_12H',
        type: 'WAIT',
        description: 'Wait 12 hours before berthing',
        planSnapshot: applyWaitModification(planSnapshot, 12)
    });

    candidates.push({
        id: 'WAIT_24H',
        type: 'WAIT',
        description: 'Wait 24 hours before berthing',
        planSnapshot: applyWaitModification(planSnapshot, 24)
    });

    // Candidate 3-5: DIVERT variations
    const alternatePorts = ['GANGAVARAM', 'GOPALPUR', 'KOLKATA'];
    for (const altPort of alternatePorts) {
        candidates.push({
            id: `DIVERT_${altPort}`,
            type: 'DIVERT',
            description: `Divert to ${altPort}`,
            planSnapshot: applyDivertModification(planSnapshot, altPort),
            alternatePort: altPort
        });
    }

    return candidates.slice(0, MAX_CANDIDATES);
}

/**
 * Score candidates using fast mode
 */
async function scoreCandidatesFast(candidates, context) {
    const scored = [];

    for (const candidate of candidates) {
        try {
            const result = await runOptimizer({
                planSnapshot: candidate.planSnapshot,
                constraints: context.constraints,
                costParameters: context.costParameters,
                dynamicInputs: context.dynamicInputs,
                mode: 'fast',
                requestMeta: {
                    candidateId: candidate.id,
                    originator: context.userId
                }
            });

            scored.push({
                ...candidate,
                fastScore: result.totalCostInr,
                fastResult: result,
                status: result.status
            });

            // Persist fast run
            await persistCostRun(result, candidate, context, 'fast');

        } catch (error) {
            logger.error(`Failed to score candidate ${candidate.id}`, { error: error.message });
            scored.push({
                ...candidate,
                fastScore: Infinity,
                status: 'ERROR',
                error: error.message
            });
        }
    }

    return scored;
}

/**
 * Rank candidates and select top-K
 */
function rankAndSelectTopK(scoredCandidates, topK) {
    return scoredCandidates
        .filter(c => c.status === 'OK')
        .sort((a, b) => a.fastScore - b.fastScore)
        .slice(0, topK);
}

/**
 * Run full optimization for top candidates
 */
async function runFullOptimizationBatch(candidates, context) {
    const results = [];

    for (const candidate of candidates) {
        try {
            const result = await runOptimizer({
                planSnapshot: candidate.planSnapshot,
                constraints: context.constraints,
                costParameters: context.costParameters,
                dynamicInputs: context.dynamicInputs,
                mode: 'full',
                requestMeta: {
                    candidateId: candidate.id,
                    originator: context.userId
                }
            });

            results.push({
                ...candidate,
                fullResult: result,
                totalCostInr: result.totalCostInr,
                status: result.status
            });

            // Persist full run
            await persistCostRun(result, candidate, context, 'full');

        } catch (error) {
            logger.error(`Failed full optimization for candidate ${candidate.id}`, { error: error.message });
        }
    }

    return results;
}

/**
 * Select best plan from full results
 */
function selectBestPlan(fullResults) {
    const validResults = fullResults.filter(r => r.status === 'OK');
    if (validResults.length === 0) return null;

    return validResults.reduce((best, current) => {
        return current.totalCostInr < best.totalCostInr ? current : best;
    });
}

/**
 * Run single optimization (for fast mode or simple cases)
 */
async function runSingleOptimization(planSnapshot, context) {
    const result = await runOptimizer({
        planSnapshot,
        constraints: context.constraints,
        costParameters: context.costParameters,
        dynamicInputs: context.dynamicInputs,
        mode: context.mode,
        requestMeta: {
            originator: context.userId
        }
    });

    // Persist run
    await persistCostRun(result, { id: 'SINGLE', type: 'SINGLE', planSnapshot }, context, context.mode);

    return result;
}

/**
 * Persist cost run to database
 */
async function persistCostRun(result, candidate, context, runMode) {
    try {
        const costRun = new CostRun({
            runId: result.requestMeta?.runId || `RUN-${Date.now()}`,
            runType: candidate.type || 'MANUAL',
            runTimestamp: new Date(),
            optimizerVersion: result.optimizerVersion || 'unknown',
            inputSnapshot: {
                planSnapshot: candidate.planSnapshot,
                constraints: context.constraints,
                costParameters: context.costParameters
            },
            resultCostBreakdown: {
                totalCostInr: result.totalCostInr,
                components: result.components
            },
            perVesselBreakdown: result.perVessel || [],
            runDurationMs: result.runtimeMs || 0,
            runStatus: result.status === 'OK' ? 'SUCCESS' : result.status,
            runnerUser: context.userId,
            runnerRole: context.userRole,
            runMetrics: {
                cpuMs: result.runtimeMs || 0,
                calls: 1
            },
            tags: [runMode, candidate.type],
            notes: candidate.description
        });

        await costRun.save();
        logger.info('Cost run persisted', { runId: costRun.runId, mode: runMode });

    } catch (error) {
        logger.error('Failed to persist cost run', { error: error.message });
    }
}

// Helper functions for candidate modifications
function applyWaitModification(planSnapshot, hours) {
    // Clone and modify ETAs
    const modified = JSON.parse(JSON.stringify(planSnapshot));
    if (modified.vesselCalls) {
        for (const vesselCall of modified.vesselCalls) {
            if (vesselCall.eta) {
                const eta = new Date(vesselCall.eta);
                eta.setHours(eta.getHours() + hours);
                vesselCall.eta = eta.toISOString();
            }
        }
    }
    return modified;
}

function applyDivertModification(planSnapshot, alternatePort) {
    // Clone and replace first port with alternate
    const modified = JSON.parse(JSON.stringify(planSnapshot));
    if (modified.vesselCalls && modified.vesselCalls[0] && modified.vesselCalls[0].calls) {
        modified.vesselCalls[0].calls[0].portCode = alternatePort;
    }
    return modified;
}

// Data fetching functions (stubs - replace with real implementations)
async function fetchRakeAvailability(planSnapshot) {
    // TODO: Call rail service
    return {
        PARADIP: { availableRakes: 8, capacityTonPerRake: 6000 },
        HALDIA: { availableRakes: 4, capacityTonPerRake: 6000 },
        VIZAG: { availableRakes: 6, capacityTonPerRake: 6000 }
    };
}

async function fetchAIDelayPredictions(planSnapshot) {
    // TODO: Call AI predictor service
    return {};
}

async function fetchHistoricalStats() {
    return {
        PARADIP: { meanHours: 18, stdHours: 12, p90: 36 },
        VIZAG: { meanHours: 14, stdHours: 9, p90: 30 },
        HALDIA: { meanHours: 28, stdHours: 20, p90: 60 }
    };
}

async function fetchVesselPositions(planSnapshot) {
    // TODO: Call AIS service
    return {};
}

async function fetchPortStockAges(planSnapshot) {
    // TODO: Call port/stock service
    return {};
}

async function getCostParameters() {
    return {
        bunkerUsdPerTon: 420,
        steamingConsumptionTonPerDayPerCapesize: 60,
        steamingSpeedKn: 12.5,
        extraSteamingCostPerNmUsd: 0.85,
        exchangeRateUsdToInr: 83.5,
        demurrageRatePerDayUsd: 18000,
        transhipCostPerTonUsd: 1.45,
        storageRatePerTonPerDayInr: 25,
        safetyMarginHours: 4
    };
}

function emitProgress(planId, message, progress) {
    try {
        emitPlanEvent(planId, {
            type: 'optimization:progress',
            message,
            progress
        });
    } catch (error) {
        // Socket not available - ignore
    }
}

module.exports = {
    optimizePlan,
    buildDynamicInputs,
    validateHardConstraints,
    generateCandidates
};
