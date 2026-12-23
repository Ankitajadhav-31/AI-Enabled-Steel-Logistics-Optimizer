/**
 * Contingency Handling Service
 * 
 * Generates and evaluates contingency options for vessel disruptions
 * Integrates with optimizer, AI predictor, and sensitivity module
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const ContingencySet = require('../models/ContingencySet');
const ContingencyOption = require('../models/ContingencyOption');
const ContingencyAudit = require('../models/ContingencyAudit');
const logger = require('../config/logger');
const optimizerAdapter = require('./optimizerAdapter');
const policyEngine = require('./policyEngine');
const { emitProgress } = require('./socketServer');
const { computeCostDelta } = require('./sensitivityService');

const SEED_DIR = path.join(__dirname, '..', 'seed-data');
const DEFAULT_MAX_CANDIDATES = 50;
const DEFAULT_TOP_K = 5;

// Load seed data
let portsMaster = [];
let transshipHubs = [];
let railLinks = [];
let costParams = {};
let preBerthingStats = {};

function loadSeedData() {
    try {
        portsMaster = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'ports_master.json'), 'utf8'));
        transshipHubs = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'transshipment_hubs.json'), 'utf8'));
        railLinks = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'rail_links_and_times.json'), 'utf8'));
        costParams = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'cost_parameters_dynamic.json'), 'utf8'));
        preBerthingStats = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'historical_preberthing_stats.json'), 'utf8'));
        logger.info('[contingencyService] Seed data loaded');
    } catch (e) {
        logger.warn('[contingencyService] Could not load seed data:', e.message);
    }
}
loadSeedData();

// AI Prediction cache
const aiPredictionCache = new Map();
const AI_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Get AI delay prediction (with caching)
 */
async function getDelayPrediction(vesselId, portCode, eta) {
    const cacheKey = `delay:${vesselId}:${portCode}:${eta}`;
    const cached = aiPredictionCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < AI_CACHE_TTL) {
        return cached.value;
    }

    try {
        // Try calling AI predictor endpoint
        const axios = require('axios');
        const response = await axios.post('http://localhost:5000/api/ai/predict/delay', {
            vesselId, portCode, eta
        }, { timeout: 5000 });

        const prediction = response.data?.prediction || { delayHours: 0, confidence: 0.5 };
        aiPredictionCache.set(cacheKey, { value: prediction, timestamp: Date.now() });
        return prediction;
    } catch (e) {
        // Fallback to heuristic based on historical stats
        const stats = preBerthingStats[portCode] || { meanPreBerthingHours: 20, stdPreBerthingHours: 10 };
        const prediction = {
            delayHours: stats.meanPreBerthingHours,
            confidence: 0.6,
            source: 'historical'
        };
        aiPredictionCache.set(cacheKey, { value: prediction, timestamp: Date.now() });
        return prediction;
    }
}

/**
 * Get demurrage prediction
 */
async function getDemurragePrediction(vesselId, portCode, waitHours) {
    const cacheKey = `demurrage:${vesselId}:${portCode}:${waitHours}`;
    const cached = aiPredictionCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < AI_CACHE_TTL) {
        return cached.value;
    }

    try {
        const axios = require('axios');
        const response = await axios.post('http://localhost:5000/api/ai/predict/demurrage', {
            vesselId, portCode, waitHours
        }, { timeout: 5000 });

        const prediction = response.data?.prediction || { demurrageInr: 0, confidence: 0.5 };
        aiPredictionCache.set(cacheKey, { value: prediction, timestamp: Date.now() });
        return prediction;
    } catch (e) {
        // Fallback calculation
        const demurragePerDay = costParams.demurrageRatePerDayUsd * costParams.exchangeRateUsdToInr;
        const prediction = {
            demurrageInr: (waitHours / 24) * demurragePerDay,
            confidence: 0.7,
            source: 'calculated'
        };
        aiPredictionCache.set(cacheKey, { value: prediction, timestamp: Date.now() });
        return prediction;
    }
}

/**
 * Calculate port distance
 */
function getPortDistance(fromPort, toPort) {
    const key1 = `${fromPort}_${toPort}`;
    const key2 = `${toPort}_${fromPort}`;
    return costParams.portDistancesNm?.[key1] || costParams.portDistancesNm?.[key2] || 200;
}

/**
 * Calculate extra steaming cost
 */
function calculateExtraSteamingCost(distanceNm) {
    const steamingHours = distanceNm / (costParams.vesselSpeedKnots || 12.5);
    const steamingDays = steamingHours / 24;
    const bunkerConsumption = steamingDays * costParams.steamingConsumptionTonPerDayPerCapesize;
    const bunkerCostUsd = bunkerConsumption * costParams.bunkerUsdPerTon;
    return bunkerCostUsd * costParams.exchangeRateUsdToInr;
}


/**
 * Generate WAIT candidates
 */
function generateWaitCandidates(triggerEvent, basePlan) {
    const waitWindows = [6, 12, 24, 48]; // hours
    const candidates = [];

    for (const hours of waitWindows) {
        candidates.push({
            type: 'WAIT',
            params: {
                waitHours: hours,
                vesselId: triggerEvent.vesselId,
                originalPort: triggerEvent.plannedNextPort
            },
            name: `Wait ${hours}h at ${triggerEvent.currentPort || 'anchorage'}`,
            description: `Hold vessel for ${hours} hours before proceeding to ${triggerEvent.plannedNextPort}`
        });
    }

    return candidates;
}

/**
 * Generate DIVERT candidates
 */
function generateDivertCandidates(triggerEvent, basePlan, policy) {
    const candidates = [];
    const vesselDraft = triggerEvent.vesselDraftM || 15;
    const originalPort = triggerEvent.plannedNextPort;

    // Find eligible alternate ports
    const eligiblePorts = portsMaster.filter(port => {
        if (port.code === originalPort) return false;
        if (port.maxDraftM < vesselDraft) return false;
        if (!port.railConnectivity) return false;
        if (policy?.mustNotDivertTo?.includes(port.code)) return false;
        return true;
    });

    for (const port of eligiblePorts) {
        const extraDistance = getPortDistance(originalPort, port.code);

        candidates.push({
            type: 'DIVERT',
            params: {
                divertToPort: port.code,
                extraSteamingNm: extraDistance,
                vesselId: triggerEvent.vesselId,
                originalPort,
                targetPlant: basePlan?.targetPlant || 'DURGAPUR_PLANT'
            },
            name: `Divert to ${port.name}`,
            description: `Redirect vessel to ${port.name} (+${extraDistance}nm steaming)`
        });
    }

    return candidates;
}

/**
 * Generate TRANSHIP candidates
 */
function generateTranshipCandidates(triggerEvent, basePlan, policy) {
    const candidates = [];
    const vesselDraft = triggerEvent.vesselDraftM || 15;
    const parcelTons = triggerEvent.parcelTons || 50000;

    for (const hub of transshipHubs) {
        // Check if hub can handle the vessel
        if (hub.maxLighterDraftM < vesselDraft * 0.7) continue; // Lighter needs less draft

        const lighteringTons = Math.min(parcelTons * 0.5, hub.capacityLighteringTonsPerDay * 2);

        candidates.push({
            type: 'TRANSHIP',
            params: {
                transhipHub: hub.hubCode,
                lighteringTons,
                onwardMode: 'RAIL',
                vesselId: triggerEvent.vesselId,
                originalPort: triggerEvent.plannedNextPort,
                targetPlant: basePlan?.targetPlant || 'DURGAPUR_PLANT'
            },
            name: `Tranship via ${hub.hubCode}`,
            description: `Lighter ${lighteringTons.toLocaleString()}t at ${hub.hubCode}, forward by rail`
        });
    }

    return candidates;
}

/**
 * Generate REROUTE candidates
 */
function generateRerouteCandidates(triggerEvent, basePlan, policy) {
    const candidates = [];
    const vesselDraft = triggerEvent.vesselDraftM || 15;
    const originalPort = triggerEvent.plannedNextPort;

    // Generate alternative port sequences
    const eligiblePorts = portsMaster.filter(p =>
        p.maxDraftM >= vesselDraft && p.railConnectivity
    ).map(p => p.code);

    // Simple reroute: skip problematic port
    if (originalPort !== 'HALDIA') {
        const sequence1 = eligiblePorts.filter(p => p !== originalPort).slice(0, 2);
        if (sequence1.length > 0) {
            candidates.push({
                type: 'REROUTE',
                params: {
                    newPortSequence: sequence1,
                    vesselId: triggerEvent.vesselId,
                    originalPort,
                    rakeReschedule: { required: true }
                },
                name: `Reroute: ${sequence1.join(' → ')}`,
                description: `Skip ${originalPort}, discharge at ${sequence1.join(', ')}`
            });
        }
    }

    // Partial discharge reroute
    const partialSequence = [eligiblePorts[0], originalPort].filter(Boolean);
    if (partialSequence.length === 2 && partialSequence[0] !== originalPort) {
        candidates.push({
            type: 'REROUTE',
            params: {
                newPortSequence: partialSequence,
                vesselId: triggerEvent.vesselId,
                originalPort,
                partialDischarge: true,
                rakeReschedule: { required: true }
            },
            name: `Partial discharge: ${partialSequence.join(' → ')}`,
            description: `Partial discharge at ${partialSequence[0]}, complete at ${originalPort}`
        });
    }

    return candidates;
}

/**
 * Generate all candidate options
 */
async function generateCandidates(triggerEvent, basePlanSnapshot, policy = {}, options = {}) {
    const maxCandidates = options.maxCandidates || DEFAULT_MAX_CANDIDATES;

    logger.info(`[contingency] Generating candidates for trigger ${triggerEvent.triggerId}`);

    const allCandidates = [
        ...generateWaitCandidates(triggerEvent, basePlanSnapshot),
        ...generateDivertCandidates(triggerEvent, basePlanSnapshot, policy),
        ...generateTranshipCandidates(triggerEvent, basePlanSnapshot, policy),
        ...generateRerouteCandidates(triggerEvent, basePlanSnapshot, policy)
    ];

    // Cap candidates
    let candidates = allCandidates;
    if (candidates.length > maxCandidates) {
        // Stratified sampling: keep proportional mix of types
        const byType = {};
        for (const c of candidates) {
            if (!byType[c.type]) byType[c.type] = [];
            byType[c.type].push(c);
        }

        const perType = Math.floor(maxCandidates / Object.keys(byType).length);
        candidates = [];
        for (const type of Object.keys(byType)) {
            candidates.push(...byType[type].slice(0, perType));
        }
    }

    // Assign IDs
    candidates.forEach((c, i) => {
        c.optionId = `OPT-${uuidv4().slice(0, 8)}`;
    });

    logger.info(`[contingency] Generated ${candidates.length} candidates`);
    return candidates;
}


/**
 * Fast estimate for a single candidate (heuristic-based)
 */
async function estimateCandidateFast(candidate, baseCostBreakdown, triggerEvent) {
    const start = Date.now();
    const baseTotal = baseCostBreakdown?.totalCostInr || 150000000;
    const baseComponents = baseCostBreakdown?.components || {};

    let costDelta = 0;
    let etaDeltaHours = 0;
    let riskScore = 0.5;
    const riskFactors = [];
    let demurrageAvoided = 0;
    let demurrageAdded = 0;

    const components = { ...baseComponents };

    switch (candidate.type) {
        case 'WAIT': {
            const waitHours = candidate.params.waitHours || 12;
            etaDeltaHours = waitHours;

            // Demurrage cost for waiting
            const demurragePred = await getDemurragePrediction(
                candidate.params.vesselId,
                candidate.params.originalPort,
                waitHours
            );
            demurrageAdded = demurragePred.demurrageInr;
            costDelta = demurrageAdded;
            components.demurrageInr = (baseComponents.demurrageInr || 0) + demurrageAdded;

            // Risk: longer wait = higher risk of further delays
            riskScore = Math.min(0.3 + (waitHours / 100), 0.8);
            if (waitHours > 24) riskFactors.push('Extended wait increases uncertainty');
            break;
        }

        case 'DIVERT': {
            const extraNm = candidate.params.extraSteamingNm || 200;
            const divertPort = candidate.params.divertToPort;

            // Extra steaming cost
            const steamingCost = calculateExtraSteamingCost(extraNm);
            components.extraSteamingInr = steamingCost;

            // ETA impact
            etaDeltaHours = extraNm / (costParams.vesselSpeedKnots || 12.5);

            // Port handling difference
            const origPort = portsMaster.find(p => p.code === candidate.params.originalPort);
            const newPort = portsMaster.find(p => p.code === divertPort);
            const handlingDelta = ((newPort?.stevedoringRatePerTonInr || 50) -
                (origPort?.stevedoringRatePerTonInr || 50)) *
                (triggerEvent.parcelTons || 50000);
            components.portHandlingInr = (baseComponents.portHandlingInr || 0) + handlingDelta;

            // Rail freight difference
            const origRail = railLinks.find(r => r.fromPort === candidate.params.originalPort);
            const newRail = railLinks.find(r => r.fromPort === divertPort);
            const railDelta = ((newRail?.freightPerTonInr || 1200) -
                (origRail?.freightPerTonInr || 1200)) *
                (triggerEvent.parcelTons || 50000);
            components.railwayFreightInr = (baseComponents.railwayFreightInr || 0) + railDelta;

            // Demurrage avoided at original port
            const delayPred = await getDelayPrediction(
                candidate.params.vesselId,
                candidate.params.originalPort,
                triggerEvent.eta
            );
            demurrageAvoided = (delayPred.delayHours / 24) *
                costParams.demurrageRatePerDayUsd *
                costParams.exchangeRateUsdToInr;

            costDelta = steamingCost + handlingDelta + railDelta - demurrageAvoided;

            // Risk based on new port stats
            const newPortStats = preBerthingStats[divertPort] || { meanPreBerthingHours: 15 };
            riskScore = Math.min(0.2 + (newPortStats.meanPreBerthingHours / 100), 0.7);
            riskFactors.push(`${divertPort} avg pre-berthing: ${newPortStats.meanPreBerthingHours}h`);
            break;
        }

        case 'TRANSHIP': {
            const hub = transshipHubs.find(h => h.hubCode === candidate.params.transhipHub);
            const lighteringTons = candidate.params.lighteringTons || 25000;

            // Tranship cost
            const transhipCost = lighteringTons * (hub?.transhipCostPerTonInr || 100);
            components.transhipInr = transhipCost;

            // Additional rail for transhipped portion
            const additionalRail = lighteringTons * 1300; // Avg rail cost
            components.railwayFreightInr = (baseComponents.railwayFreightInr || 0) + additionalRail;

            // ETA impact (lightering takes time)
            etaDeltaHours = (lighteringTons / (hub?.capacityLighteringTonsPerDay || 10000)) * 24;

            // Demurrage avoided
            demurrageAvoided = 24 * costParams.demurrageRatePerDayUsd * costParams.exchangeRateUsdToInr;

            costDelta = transhipCost + additionalRail - demurrageAvoided;

            riskScore = 0.4; // Moderate risk
            riskFactors.push('Tranship operations add complexity');
            break;
        }

        case 'REROUTE': {
            const newSequence = candidate.params.newPortSequence || [];

            // Calculate total distance change
            let extraDistance = 0;
            for (let i = 0; i < newSequence.length - 1; i++) {
                extraDistance += getPortDistance(newSequence[i], newSequence[i + 1]);
            }

            const steamingCost = calculateExtraSteamingCost(extraDistance * 0.3); // Partial extra
            components.extraSteamingInr = steamingCost;

            // ETA impact
            etaDeltaHours = (extraDistance * 0.3) / (costParams.vesselSpeedKnots || 12.5);

            // Rake reschedule cost (estimated)
            const rescheduleCost = 500000; // Fixed estimate
            components.otherInr = (baseComponents.otherInr || 0) + rescheduleCost;

            costDelta = steamingCost + rescheduleCost;

            riskScore = 0.5;
            riskFactors.push('Reroute requires coordination across multiple ports');
            if (candidate.params.rakeReschedule?.required) {
                riskFactors.push('Rake reschedule required');
                riskScore += 0.1;
            }
            break;
        }
    }

    const totalCost = baseTotal + costDelta;

    return {
        costBreakdown: {
            totalCostInr: totalCost,
            components
        },
        costDeltaInr: costDelta,
        costDeltaPercent: (costDelta / baseTotal) * 100,
        etaChange: {
            originalEta: triggerEvent.eta,
            newEta: new Date(new Date(triggerEvent.eta).getTime() + etaDeltaHours * 60 * 60 * 1000),
            deltaHours: etaDeltaHours
        },
        riskScore: Math.min(riskScore, 1),
        riskFactors,
        demurrageAvoided,
        demurrageAdded,
        confidence: 0.7,
        runTimeMs: Date.now() - start
    };
}

/**
 * Run full optimizer for a candidate
 */
async function runCandidateFull(candidate, basePlanSnapshot, baseCostBreakdown, opts = {}) {
    const start = Date.now();

    try {
        // Prepare plan snapshot with candidate overrides
        const planSnapshot = JSON.parse(JSON.stringify(basePlanSnapshot || {}));

        // Apply candidate-specific modifications
        switch (candidate.type) {
            case 'WAIT':
                // Shift ETAs
                if (planSnapshot.vesselCalls) {
                    for (const vc of planSnapshot.vesselCalls) {
                        if (vc.vesselId === candidate.params.vesselId && vc.eta) {
                            const dt = new Date(vc.eta);
                            dt.setHours(dt.getHours() + candidate.params.waitHours);
                            vc.eta = dt.toISOString();
                        }
                    }
                }
                break;

            case 'DIVERT':
                // Change port call
                if (planSnapshot.vesselCalls) {
                    for (const vc of planSnapshot.vesselCalls) {
                        if (vc.vesselId === candidate.params.vesselId &&
                            vc.portCode === candidate.params.originalPort) {
                            vc.portCode = candidate.params.divertToPort;
                        }
                    }
                }
                break;

            case 'TRANSHIP':
                // Add tranship operation
                planSnapshot.transhipOperations = planSnapshot.transhipOperations || [];
                planSnapshot.transhipOperations.push({
                    vesselId: candidate.params.vesselId,
                    hub: candidate.params.transhipHub,
                    tons: candidate.params.lighteringTons
                });
                break;

            case 'REROUTE':
                // Update port sequence
                if (planSnapshot.vesselCalls) {
                    const vesselCalls = planSnapshot.vesselCalls.filter(
                        vc => vc.vesselId === candidate.params.vesselId
                    );
                    // Rebuild calls based on new sequence
                    candidate.params.newPortSequence.forEach((portCode, i) => {
                        if (vesselCalls[i]) {
                            vesselCalls[i].portCode = portCode;
                        }
                    });
                }
                break;
        }

        // Run optimizer
        const optimizerResult = await optimizerAdapter.runOptimizer(planSnapshot, {
            overrides: candidate.params,
            mode: 'full',
            baseCostBreakdown,
            timeoutMs: opts.timeoutMs || 120000
        });

        // Compute waterfall
        const waterfall = computeCostDelta(baseCostBreakdown, optimizerResult);
        const costDelta = optimizerResult.totalCostInr - (baseCostBreakdown?.totalCostInr || 0);

        return {
            costBreakdown: optimizerResult,
            costDeltaInr: costDelta,
            costDeltaPercent: (costDelta / (baseCostBreakdown?.totalCostInr || 1)) * 100,
            etaChange: candidate.fastEstimate?.etaChange,
            riskScore: candidate.fastEstimate?.riskScore || 0.5,
            riskFactors: candidate.fastEstimate?.riskFactors || [],
            demurrageAvoided: candidate.fastEstimate?.demurrageAvoided || 0,
            demurrageAdded: candidate.fastEstimate?.demurrageAdded || 0,
            confidence: 0.9,
            waterfall,
            planSnapshot,
            runTimeMs: Date.now() - start
        };
    } catch (err) {
        logger.error(`[contingency] Full run failed for ${candidate.optionId}:`, err);
        throw err;
    }
}


/**
 * Create a contingency set and generate candidates
 */
async function createContingencySet(triggerEvent, basePlanSnapshot, baseCostBreakdown, policy = {}, options = {}) {
    const setId = `CSET-${uuidv4().slice(0, 8)}`;
    const user = options.createdBy || 'system';

    // Create set document
    const setDoc = new ContingencySet({
        setId,
        name: `Contingency for ${triggerEvent.vesselId} - ${triggerEvent.reason?.slice(0, 50)}`,
        description: triggerEvent.notes,
        createdBy: user,
        basePlanSnapshot,
        baseCostBreakdown,
        triggerEvent,
        policy,
        status: 'GENERATING'
    });
    await setDoc.save();

    // Audit log
    await writeAudit(user, 'SET_CREATED', { setId, triggerId: triggerEvent.triggerId });

    emitProgress(setId, { type: 'started', triggerId: triggerEvent.triggerId });

    try {
        // Generate candidates
        const candidates = await generateCandidates(triggerEvent, basePlanSnapshot, policy, options);

        emitProgress(setId, { type: 'candidates_generated', count: candidates.length });

        // Run fast estimates for all candidates
        const optionDocs = [];
        for (let i = 0; i < candidates.length; i++) {
            const candidate = candidates[i];

            try {
                const fastEstimate = await estimateCandidateFast(candidate, baseCostBreakdown, triggerEvent);

                // Evaluate against policy
                const policyEval = policyEngine.evaluateOption(candidate, policy, {
                    vesselDraftM: triggerEvent.vesselDraftM,
                    portsMaster
                });

                // Generate implementation actions
                const actions = policyEngine.generateImplementationActions(candidate, { triggerEvent });

                // Get required approvals
                const approvals = policyEngine.getRequiredApprovals(fastEstimate.costDeltaInr, policy);

                const optionDoc = new ContingencyOption({
                    optionId: candidate.optionId,
                    setId,
                    type: candidate.type,
                    name: candidate.name,
                    description: candidate.description,
                    params: candidate.params,
                    fastEstimate,
                    policyViolations: policyEval.violations,
                    policyPenalty: policyEval.penalty,
                    implementationActions: actions,
                    approvalsRequired: approvals.map(a => ({ role: a.role, reason: a.reason, approved: false })),
                    status: 'FAST_COMPLETE'
                });

                await optionDoc.save();
                optionDocs.push(optionDoc);
                setDoc.options.push(optionDoc._id);

                emitProgress(setId, {
                    type: 'fast_estimate_done',
                    optionId: candidate.optionId,
                    index: i + 1,
                    total: candidates.length,
                    costDelta: fastEstimate.costDeltaInr
                });
            } catch (err) {
                logger.error(`[contingency] Fast estimate failed for ${candidate.optionId}:`, err);
            }
        }

        // Score and rank
        const scored = policyEngine.scoreAndRankCandidates(optionDocs, baseCostBreakdown?.totalCostInr, policy);

        // Update ranks in DB
        for (const opt of scored) {
            await ContingencyOption.updateOne(
                { optionId: opt.optionId },
                { score: opt.score, rank: opt.rank }
            );
        }

        // Update set
        setDoc.progress = { total: optionDocs.length, completed: optionDocs.length, failed: 0 };
        setDoc.status = 'READY';

        if (scored.length > 0) {
            setDoc.resultSummary = {
                bestOption: scored[0].optionId,
                lowestCostDelta: scored[0].fastEstimate?.costDeltaInr,
                recommendedAction: scored[0].type
            };
        }

        await setDoc.save();
        await writeAudit(user, 'CANDIDATES_GENERATED', { setId, count: optionDocs.length });

        emitProgress(setId, { type: 'ready', optionCount: optionDocs.length });

        return { set: setDoc, options: scored };
    } catch (err) {
        setDoc.status = 'FAILED';
        setDoc.notes = err.message;
        await setDoc.save();
        throw err;
    }
}

/**
 * Run full optimization for top-K candidates
 */
async function runFullOptimization(setId, topK = DEFAULT_TOP_K, opts = {}) {
    const setDoc = await ContingencySet.findOne({ setId }).exec();
    if (!setDoc) throw new Error(`ContingencySet not found: ${setId}`);

    const user = opts.user || 'system';

    setDoc.status = 'RUNNING_FULL';
    await setDoc.save();

    await writeAudit(user, 'FULL_RUN_STARTED', { setId, topK });
    emitProgress(setId, { type: 'full_run_started', topK });

    try {
        // Get top-K options by rank
        const options = await ContingencyOption.find({ setId })
            .sort({ rank: 1 })
            .limit(topK)
            .exec();

        let completed = 0;
        let failed = 0;

        for (const option of options) {
            try {
                option.status = 'RUNNING_FULL';
                await option.save();

                const fullResult = await runCandidateFull(
                    option,
                    setDoc.basePlanSnapshot,
                    setDoc.baseCostBreakdown,
                    opts
                );

                option.fullEstimate = fullResult;
                option.waterfall = fullResult.waterfall;
                option.planSnapshot = fullResult.planSnapshot;
                option.status = 'COMPLETE';
                option.runTimeMs = fullResult.runTimeMs;
                await option.save();

                completed++;

                emitProgress(setId, {
                    type: 'full_run_item_done',
                    optionId: option.optionId,
                    completed,
                    total: options.length,
                    costDelta: fullResult.costDeltaInr
                });
            } catch (err) {
                option.status = 'FAILED';
                option.errorMessage = err.message;
                await option.save();
                failed++;

                emitProgress(setId, {
                    type: 'full_run_item_failed',
                    optionId: option.optionId,
                    error: err.message
                });
            }
        }

        // Re-rank based on full estimates
        const completedOptions = await ContingencyOption.find({
            setId,
            status: 'COMPLETE'
        }).exec();

        const reScored = policyEngine.scoreAndRankCandidates(
            completedOptions.map(o => ({
                ...o.toObject(),
                fastEstimate: o.fullEstimate || o.fastEstimate
            })),
            setDoc.baseCostBreakdown?.totalCostInr,
            setDoc.policy
        );

        for (const opt of reScored) {
            await ContingencyOption.updateOne(
                { optionId: opt.optionId },
                { score: opt.score, rank: opt.rank }
            );
        }

        // Update set
        setDoc.progress = { total: options.length, completed, failed };
        setDoc.status = completed > 0 ? 'COMPLETE' : 'FAILED';
        setDoc.completedAt = new Date();

        if (reScored.length > 0) {
            setDoc.resultSummary = {
                bestOption: reScored[0].optionId,
                lowestCostDelta: reScored[0].fullEstimate?.costDeltaInr || reScored[0].fastEstimate?.costDeltaInr,
                recommendedAction: reScored[0].type
            };
        }

        await setDoc.save();
        await writeAudit(user, 'FULL_RUN_COMPLETE', { setId, completed, failed });

        emitProgress(setId, { type: 'complete', completed, failed });

        return { set: setDoc, completed, failed };
    } catch (err) {
        setDoc.status = 'FAILED';
        setDoc.notes = err.message;
        await setDoc.save();
        throw err;
    }
}

/**
 * Apply a selected option
 */
async function applyOption(optionId, user, notes = '') {
    const option = await ContingencyOption.findOne({ optionId }).exec();
    if (!option) throw new Error(`Option not found: ${optionId}`);

    const setDoc = await ContingencySet.findOne({ setId: option.setId }).exec();

    // Check approvals
    const pendingApprovals = option.approvalsRequired.filter(a => !a.approved);
    if (pendingApprovals.length > 0) {
        throw new Error(`Pending approvals required: ${pendingApprovals.map(a => a.role).join(', ')}`);
    }

    option.status = 'APPLIED';
    option.appliedBy = user;
    option.appliedAt = new Date();
    option.notes = notes;
    await option.save();

    // Update set status
    setDoc.status = 'APPLIED';
    await setDoc.save();

    await writeAudit(user, 'OPTION_APPLIED', {
        optionId,
        setId: option.setId,
        type: option.type,
        costDelta: option.fullEstimate?.costDeltaInr || option.fastEstimate?.costDeltaInr
    });

    // Emit event for downstream systems
    emitProgress(option.setId, {
        type: 'option_applied',
        optionId,
        appliedBy: user
    });

    return option;
}

/**
 * Write audit log entry
 */
async function writeAudit(user, action, details = {}, notes = '') {
    const audit = new ContingencyAudit({
        auditId: `AUD-${uuidv4().slice(0, 8)}`,
        setId: details.setId,
        optionId: details.optionId,
        user,
        action,
        details,
        notes
    });
    await audit.save();
    return audit;
}

/**
 * Get contingency set with options
 */
async function getContingencySet(setId) {
    const setDoc = await ContingencySet.findOne({ setId }).exec();
    if (!setDoc) return null;

    const options = await ContingencyOption.find({ setId })
        .sort({ rank: 1 })
        .exec();

    return { set: setDoc, options };
}

/**
 * Export to CSV
 */
async function exportToCSV(setId) {
    const { set, options } = await getContingencySet(setId);
    if (!set) throw new Error('Set not found');

    const headers = [
        'Rank', 'Option ID', 'Type', 'Name', 'Cost Delta (INR)', 'Cost Delta %',
        'ETA Change (hrs)', 'Risk Score', 'Status', 'Policy Violations'
    ];

    const rows = options.map(o => {
        const estimate = o.fullEstimate || o.fastEstimate;
        return [
            o.rank,
            o.optionId,
            o.type,
            `"${o.name}"`,
            estimate?.costDeltaInr?.toFixed(0) || '',
            estimate?.costDeltaPercent?.toFixed(2) || '',
            estimate?.etaChange?.deltaHours?.toFixed(1) || '',
            estimate?.riskScore?.toFixed(2) || '',
            o.status,
            `"${(o.policyViolations || []).join('; ')}"`
        ];
    });

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    return csv;
}

/**
 * Get audit trail for a set
 */
async function getAuditTrail(setId) {
    return ContingencyAudit.find({ setId })
        .sort({ createdAt: -1 })
        .exec();
}

module.exports = {
    generateCandidates,
    estimateCandidateFast,
    runCandidateFull,
    createContingencySet,
    runFullOptimization,
    applyOption,
    getContingencySet,
    exportToCSV,
    getAuditTrail,
    writeAudit,
    // Expose for testing
    getDelayPrediction,
    getDemurragePrediction,
    loadSeedData
};
