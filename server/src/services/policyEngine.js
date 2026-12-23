/**
 * Policy Engine for Contingency Handling
 * 
 * Evaluates business rules and constraints for contingency options
 */

const logger = require('../config/logger');

// Default policy rules
const DEFAULT_POLICY = {
    // Port constraints
    mustNotDivertTo: [],
    minPortDraftM: 0,

    // Haldia sequence constraint
    haldiaSequenceConstraint: {
        enabled: true,
        requiredPosition: 2, // Must be 2nd in sequence
        penalty: 1000000 // INR penalty if violated
    },

    // Vessel constraints
    maxPortCallsPerVessel: 4,

    // Cost thresholds
    approvalThresholds: [
        { maxCostDeltaInr: 5000000, requiredRole: 'planner' },
        { maxCostDeltaInr: 20000000, requiredRole: 'senior-planner' },
        { maxCostDeltaInr: Infinity, requiredRole: 'admin' }
    ],

    // Risk thresholds
    maxAcceptableRiskScore: 0.7,

    // Scoring weights
    scoringWeights: {
        costDelta: 0.4,
        riskScore: 0.3,
        etaImpact: 0.2,
        policyCompliance: 0.1
    }
};

/**
 * Evaluate a candidate option against policy rules
 */
function evaluateOption(option, policy = {}, context = {}) {
    const mergedPolicy = { ...DEFAULT_POLICY, ...policy };
    const violations = [];
    let penalty = 0;

    const { vesselDraftM, portsMaster = [] } = context;

    // 1. Check port draft constraint for DIVERT options
    if (option.type === 'DIVERT' && option.params?.divertToPort) {
        const targetPort = portsMaster.find(p => p.code === option.params.divertToPort);

        if (targetPort) {
            // Check if vessel draft exceeds port max draft
            if (vesselDraftM && targetPort.maxDraftM < vesselDraftM) {
                violations.push(`Port ${option.params.divertToPort} max draft (${targetPort.maxDraftM}m) < vessel draft (${vesselDraftM}m)`);
                penalty += 10000000; // Heavy penalty - effectively disqualifies
            }

            // Check minimum draft policy
            if (targetPort.maxDraftM < mergedPolicy.minPortDraftM) {
                violations.push(`Port ${option.params.divertToPort} draft below minimum policy threshold`);
                penalty += 500000;
            }
        }

        // Check must-not-divert list
        if (mergedPolicy.mustNotDivertTo.includes(option.params.divertToPort)) {
            violations.push(`Port ${option.params.divertToPort} is on must-not-divert list`);
            penalty += 10000000;
        }
    }

    // 2. Check Haldia sequence constraint
    if (mergedPolicy.haldiaSequenceConstraint?.enabled) {
        const portSequence = option.params?.newPortSequence || [];
        const haldiaIndex = portSequence.indexOf('HALDIA');

        if (haldiaIndex !== -1) {
            const requiredPos = mergedPolicy.haldiaSequenceConstraint.requiredPosition;
            if (haldiaIndex + 1 !== requiredPos) {
                violations.push(`Haldia must be at position ${requiredPos} in sequence (found at ${haldiaIndex + 1})`);
                penalty += mergedPolicy.haldiaSequenceConstraint.penalty;
            }
        }
    }

    // 3. Check max port calls
    if (option.params?.newPortSequence?.length > mergedPolicy.maxPortCallsPerVessel) {
        violations.push(`Exceeds max port calls (${option.params.newPortSequence.length} > ${mergedPolicy.maxPortCallsPerVessel})`);
        penalty += 200000;
    }

    // 4. Check risk score
    const riskScore = option.fastEstimate?.riskScore || option.fullEstimate?.riskScore || 0;
    if (riskScore > mergedPolicy.maxAcceptableRiskScore) {
        violations.push(`Risk score ${(riskScore * 100).toFixed(1)}% exceeds threshold ${(mergedPolicy.maxAcceptableRiskScore * 100).toFixed(1)}%`);
        penalty += 300000 * (riskScore - mergedPolicy.maxAcceptableRiskScore);
    }

    return {
        isCompliant: violations.length === 0,
        violations,
        penalty,
        adjustedScore: penalty
    };
}

/**
 * Determine required approvals based on cost delta
 */
function getRequiredApprovals(costDeltaInr, policy = {}) {
    const mergedPolicy = { ...DEFAULT_POLICY, ...policy };
    const approvals = [];

    const absCostDelta = Math.abs(costDeltaInr);

    for (const threshold of mergedPolicy.approvalThresholds) {
        if (absCostDelta <= threshold.maxCostDeltaInr) {
            approvals.push({
                role: threshold.requiredRole,
                reason: `Cost delta ₹${absCostDelta.toLocaleString()} requires ${threshold.requiredRole} approval`
            });
            break;
        }
    }

    // High-risk options always need senior approval
    return approvals;
}

/**
 * Score and rank candidates
 */
function scoreAndRankCandidates(candidates, baseCostInr, policy = {}) {
    const mergedPolicy = { ...DEFAULT_POLICY, ...policy };
    const weights = mergedPolicy.scoringWeights;

    // Find ranges for normalization
    const costDeltas = candidates.map(c => c.fastEstimate?.costDeltaInr || 0);
    const etaDeltas = candidates.map(c => c.fastEstimate?.etaChange?.deltaHours || 0);
    const riskScores = candidates.map(c => c.fastEstimate?.riskScore || 0.5);

    const maxCostDelta = Math.max(...costDeltas.map(Math.abs), 1);
    const maxEtaDelta = Math.max(...etaDeltas.map(Math.abs), 1);

    const scored = candidates.map(candidate => {
        const costDelta = candidate.fastEstimate?.costDeltaInr || 0;
        const etaDelta = candidate.fastEstimate?.etaChange?.deltaHours || 0;
        const riskScore = candidate.fastEstimate?.riskScore || 0.5;
        const policyPenalty = candidate.policyPenalty || 0;

        // Normalize (lower is better for cost and ETA, higher is worse for risk)
        const costNorm = Math.abs(costDelta) / maxCostDelta;
        const etaNorm = Math.abs(etaDelta) / maxEtaDelta;
        const riskNorm = riskScore;
        const policyNorm = policyPenalty > 0 ? 1 : 0;

        // Weighted score (lower is better)
        const score = (
            costNorm * weights.costDelta +
            riskNorm * weights.riskScore +
            etaNorm * weights.etaImpact +
            policyNorm * weights.policyCompliance
        );

        return {
            ...candidate,
            score,
            scoreBreakdown: {
                costComponent: costNorm * weights.costDelta,
                riskComponent: riskNorm * weights.riskScore,
                etaComponent: etaNorm * weights.etaImpact,
                policyComponent: policyNorm * weights.policyCompliance
            }
        };
    });

    // Sort by score (ascending - lower is better)
    scored.sort((a, b) => a.score - b.score);

    // Assign ranks
    scored.forEach((c, i) => {
        c.rank = i + 1;
    });

    return scored;
}

/**
 * Filter candidates by policy constraints
 */
function filterByPolicy(candidates, policy = {}, context = {}) {
    return candidates.filter(candidate => {
        const evaluation = evaluateOption(candidate, policy, context);

        // Attach evaluation results
        candidate.policyViolations = evaluation.violations;
        candidate.policyPenalty = evaluation.penalty;

        // Only filter out if penalty is extremely high (effectively disqualified)
        return evaluation.penalty < 5000000;
    });
}

/**
 * Generate implementation actions for an option
 */
function generateImplementationActions(option, context = {}) {
    const actions = [];
    const now = new Date();

    switch (option.type) {
        case 'WAIT':
            actions.push({
                action: 'Notify vessel master of wait instruction',
                responsible: 'Port Operations',
                deadline: new Date(now.getTime() + 2 * 60 * 60 * 1000), // 2 hours
                status: 'PENDING'
            });
            actions.push({
                action: 'Update berth booking system',
                responsible: 'Port Coordinator',
                deadline: new Date(now.getTime() + 4 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            break;

        case 'DIVERT':
            actions.push({
                action: `Issue diversion order to ${option.params?.divertToPort}`,
                responsible: 'Vessel Operations',
                deadline: new Date(now.getTime() + 1 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            actions.push({
                action: 'Reschedule rake allocation',
                responsible: 'Rail Coordinator',
                deadline: new Date(now.getTime() + 6 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            actions.push({
                action: 'Update LOA and port documentation',
                responsible: 'Documentation',
                deadline: new Date(now.getTime() + 12 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            break;

        case 'TRANSHIP':
            actions.push({
                action: `Arrange lightering at ${option.params?.transhipHub}`,
                responsible: 'Tranship Coordinator',
                deadline: new Date(now.getTime() + 4 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            actions.push({
                action: 'Book coastal vessel or rakes for onward movement',
                responsible: 'Logistics Planner',
                deadline: new Date(now.getTime() + 8 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            actions.push({
                action: 'Coordinate sample/release for split cargo',
                responsible: 'Quality Team',
                deadline: new Date(now.getTime() + 12 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            break;

        case 'REROUTE':
            actions.push({
                action: 'Update voyage plan with new port sequence',
                responsible: 'Vessel Operations',
                deadline: new Date(now.getTime() + 2 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            actions.push({
                action: 'Reschedule all affected rake allocations',
                responsible: 'Rail Coordinator',
                deadline: new Date(now.getTime() + 8 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            actions.push({
                action: 'Notify all affected plants of revised schedule',
                responsible: 'Plant Liaison',
                deadline: new Date(now.getTime() + 4 * 60 * 60 * 1000),
                status: 'PENDING'
            });
            break;
    }

    return actions;
}

module.exports = {
    DEFAULT_POLICY,
    evaluateOption,
    getRequiredApprovals,
    scoreAndRankCandidates,
    filterByPolicy,
    generateImplementationActions
};
