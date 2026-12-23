/**
 * Approval Workflow Service
 * 
 * Handles plan submissions, approvals, escalations, and policy evaluation
 */

const { v4: uuidv4 } = require('uuid');
const ApprovalRequest = require('../models/ApprovalRequest');
const ApprovalPolicy = require('../models/ApprovalPolicy');
const ApprovalAudit = require('../models/ApprovalAudit');
const PlanVersion = require('../models/PlanVersion');
const logger = require('../config/logger');
const { emitProgress } = require('./socketServer');
const { computeCostDelta } = require('./sensitivityService');

// Metrics (if available)
let metrics;
try {
    metrics = require('./metrics');
} catch (e) {
    metrics = null;
}

// Safe operators for policy evaluation
const SAFE_OPERATORS = {
    '==': (a, b) => a === b,
    '!=': (a, b) => a !== b,
    '>': (a, b) => a > b,
    '<': (a, b) => a < b,
    '>=': (a, b) => a >= b,
    '<=': (a, b) => a <= b,
    'contains': (a, b) => Array.isArray(a) ? a.includes(b) : String(a).includes(b),
    'notContains': (a, b) => Array.isArray(a) ? !a.includes(b) : !String(a).includes(b),
    'in': (a, b) => Array.isArray(b) && b.includes(a),
    'notIn': (a, b) => Array.isArray(b) && !b.includes(a)
};

/**
 * Evaluate a single expression
 */
function evaluateExpression(expr, context) {
    if (!expr || !expr.lhs || !expr.op) return true;

    const lhsValue = context[expr.lhs];
    const op = SAFE_OPERATORS[expr.op];

    if (!op) {
        logger.warn(`Unknown operator: ${expr.op}`);
        return true;
    }

    let result = op(lhsValue, expr.rhs);

    // Handle AND condition
    if (expr.and && result) {
        const andLhs = context[expr.and.lhs];
        const andOp = SAFE_OPERATORS[expr.and.op2];
        if (andOp) {
            result = result && andOp(andLhs, expr.and.rhs2);
        }
    }

    return result;
}

/**
 * Extract policy context from plan snapshot
 */
function extractPolicyContext(planSnapshot, costBreakdown, baselineCost) {
    const context = {
        costDeltaPercent: 0,
        costDeltaInr: 0,
        containsHaldia: false,
        haldiaOrder: 0,
        divertToUnapprovedPort: false,
        totalVesselCalls: 0,
        totalRakes: 0
    };

    // Cost delta calculation
    if (costBreakdown?.totalCostInr && baselineCost) {
        context.costDeltaInr = costBreakdown.totalCostInr - baselineCost;
        context.costDeltaPercent = (context.costDeltaInr / baselineCost) * 100;
    }

    // Vessel calls analysis
    const vesselCalls = planSnapshot?.vesselCalls || [];
    context.totalVesselCalls = vesselCalls.length;

    for (const vc of vesselCalls) {
        const calls = vc.calls || [];
        for (const call of calls) {
            if (call.portCode === 'HALDIA') {
                context.containsHaldia = true;
                context.haldiaOrder = call.callOrder;
            }
        }
    }

    // Rake requirements
    const rakeReqs = planSnapshot?.rakeRequirements || [];
    context.totalRakes = rakeReqs.reduce((sum, r) => sum + (r.requiredRakes || 0), 0);

    // Approved ports list (could be loaded from config)
    const approvedPorts = ['PARADIP', 'HALDIA', 'VIZAG', 'GANGAVARAM', 'GOPALPUR'];
    for (const vc of vesselCalls) {
        const calls = vc.calls || [];
        for (const call of calls) {
            if (!approvedPorts.includes(call.portCode)) {
                context.divertToUnapprovedPort = true;
            }
        }
    }

    return context;
}

/**
 * Evaluate all active policies against a plan
 */
async function evaluatePolicies(planSnapshot, costBreakdown, baselineCost) {
    const policies = await ApprovalPolicy.find({ active: true }).sort({ priority: -1 });
    const context = extractPolicyContext(planSnapshot, costBreakdown, baselineCost);

    const results = [];
    const requiredApprovals = new Map();
    let escalationRole = null;
    const violations = [];

    for (const policy of policies) {
        for (const rule of policy.rules) {
            const matches = evaluateExpression(rule.expression, context);

            if (matches) {
                results.push({
                    policyId: policy.policyId,
                    ruleName: rule.name,
                    result: rule.type,
                    details: rule.description
                });

                // Collect required approvals
                if (rule.requiredApprovals) {
                    for (const req of rule.requiredApprovals) {
                        const existing = requiredApprovals.get(req.role) || 0;
                        requiredApprovals.set(req.role, Math.max(existing, req.count));
                    }
                }

                // Track escalation
                if (rule.escalationRole && (rule.type === 'ESCALATE' || rule.type === 'REQUIRE_SUPER')) {
                    escalationRole = rule.escalationRole;
                }

                // Track violations
                if (rule.type === 'VIOLATION') {
                    violations.push(rule.name);
                }
            }
        }
    }

    // Convert map to array
    const requiredApprovalsArray = Array.from(requiredApprovals.entries()).map(([role, count]) => ({
        role,
        count,
        fulfilled: false,
        fulfilledBy: []
    }));

    return {
        results,
        requiredApprovals: requiredApprovalsArray,
        escalationRole,
        violations,
        context
    };
}


/**
 * Create a new approval request
 */
async function createApprovalRequest({
    type,
    referencePlanId,
    referenceVersion,
    baselineVersion,
    submitter,
    submitterRole,
    description,
    attachments = [],
    planSnapshot,
    costBreakdown
}) {
    const requestId = `AR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${uuidv4().slice(0, 4)}`;

    // Get or create plan version
    let versionDoc;
    if (referenceVersion) {
        versionDoc = await PlanVersion.findOne({ versionId: referenceVersion });
    }

    if (!versionDoc && planSnapshot) {
        // Create new version
        const nextVersion = await PlanVersion.getNextVersionNumber(referencePlanId);
        const versionId = `${referencePlanId}-v${nextVersion}`;

        versionDoc = new PlanVersion({
            planId: referencePlanId,
            versionNumber: nextVersion,
            versionId,
            author: submitter,
            authorRole: submitterRole,
            notes: description,
            planSnapshot,
            costBreakdown,
            status: 'SUBMITTED'
        });
        await versionDoc.save();

        await writeAudit({
            requestId,
            planId: referencePlanId,
            versionId,
            action: 'VERSION_CREATED',
            user: submitter,
            role: submitterRole,
            comment: `Created version ${nextVersion}`
        });
    }

    // Get baseline cost for comparison
    let baselineCost = 0;
    if (baselineVersion) {
        const baselineDoc = await PlanVersion.findOne({ versionId: baselineVersion });
        baselineCost = baselineDoc?.costBreakdown?.totalCostInr || 0;
    } else {
        // Use previous version as baseline
        const prevVersion = await PlanVersion.findOne({
            planId: referencePlanId,
            versionNumber: (versionDoc?.versionNumber || 1) - 1
        });
        baselineCost = prevVersion?.costBreakdown?.totalCostInr || 0;
    }

    // Evaluate policies
    const policyEval = await evaluatePolicies(
        versionDoc?.planSnapshot || planSnapshot,
        versionDoc?.costBreakdown || costBreakdown,
        baselineCost
    );

    // Calculate cost delta
    const newCost = versionDoc?.costBreakdown?.totalCostInr || costBreakdown?.totalCostInr || 0;
    const costDeltaInr = newCost - baselineCost;
    const costDeltaPercent = baselineCost > 0 ? (costDeltaInr / baselineCost) * 100 : 0;

    // Determine priority based on cost delta
    let priority = 'MEDIUM';
    if (Math.abs(costDeltaPercent) > 15) priority = 'CRITICAL';
    else if (Math.abs(costDeltaPercent) > 10) priority = 'HIGH';
    else if (Math.abs(costDeltaPercent) < 3) priority = 'LOW';

    // Create request
    const request = new ApprovalRequest({
        requestId,
        type,
        referencePlanId,
        referencePlanVersion: versionDoc?.versionId || referenceVersion,
        baselinePlanVersion: baselineVersion,
        submitter,
        submitterRole,
        description,
        status: policyEval.escalationRole ? 'ESCALATED' : 'PENDING',
        requiredApprovals: policyEval.requiredApprovals,
        requiredApprovalsCount: policyEval.requiredApprovals.reduce((sum, r) => sum + r.count, 0),
        attachments,
        policiesApplied: policyEval.results,
        policyViolations: policyEval.violations,
        meta: {
            computedCostDeltaPercent: costDeltaPercent,
            computedCostDeltaInr: costDeltaInr,
            baselineCostInr: baselineCost,
            newCostInr: newCost,
            suggestedEscalation: policyEval.escalationRole,
            policyViolations: policyEval.violations
        },
        priority
    });

    await request.save();

    // Write audit
    await writeAudit({
        requestId,
        planId: referencePlanId,
        versionId: versionDoc?.versionId,
        action: 'SUBMIT',
        user: submitter,
        role: submitterRole,
        comment: description,
        policyResults: policyEval.results
    });

    // Emit to approver rooms
    for (const req of policyEval.requiredApprovals) {
        emitApprovalEvent(`approval:role:${req.role}`, {
            type: 'NEW_REQUEST',
            requestId,
            priority,
            submitter,
            description: description?.slice(0, 100)
        });
    }

    // Metrics
    if (metrics) {
        metrics.recordApprovalCreated(type);
    }

    logger.info(`Created approval request ${requestId} with ${policyEval.requiredApprovals.length} required approvals`);

    return {
        request,
        policyResults: policyEval.results,
        requiredApprovals: policyEval.requiredApprovals
    };
}

/**
 * List pending requests for a role
 */
async function listPendingRequests({ role, status = 'PENDING', page = 1, limit = 20, filter = {} }) {
    const query = {
        status: { $in: Array.isArray(status) ? status : [status, 'ESCALATED'] },
        'requiredApprovals.role': role,
        'requiredApprovals.fulfilled': false
    };

    if (filter.type) query.type = filter.type;
    if (filter.priority) query.priority = filter.priority;
    if (filter.submitter) query.submitter = filter.submitter;

    const total = await ApprovalRequest.countDocuments(query);
    const requests = await ApprovalRequest.find(query)
        .sort({ priority: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();

    return {
        requests,
        pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
        }
    };
}

/**
 * Submit a decision on an approval request
 */
async function submitDecision({ requestId, approver, role, decision, comment, overrideReason }) {
    const request = await ApprovalRequest.findOne({ requestId });
    if (!request) throw new Error(`Request not found: ${requestId}`);

    if (!['PENDING', 'ESCALATED'].includes(request.status)) {
        throw new Error(`Request ${requestId} is not pending (status: ${request.status})`);
    }

    // Check if role can approve
    const requiredApproval = request.requiredApprovals.find(r => r.role === role && !r.fulfilled);
    if (!requiredApproval && decision !== 'OVERRIDE') {
        throw new Error(`Role ${role} is not required for this approval or already fulfilled`);
    }

    const previousStatus = request.status;

    // Handle different decisions
    switch (decision) {
        case 'APPROVE':
            // Add approval entry
            request.approvals.push({
                approver,
                userRole: role,
                decision: 'APPROVE',
                comment,
                timestamp: new Date()
            });

            // Mark requirement as fulfilled
            if (requiredApproval) {
                requiredApproval.fulfilled = true;
                requiredApproval.fulfilledBy.push(approver);
                requiredApproval.fulfilledAt = new Date();
            }

            request.currentApprovalCount++;

            // Check if all approvals received
            const allFulfilled = request.requiredApprovals.every(r => r.fulfilled);
            if (allFulfilled) {
                request.status = 'APPROVED';
                request.resolvedBy = approver;
                request.resolvedAt = new Date();

                // Update plan version status
                await PlanVersion.updateOne(
                    { versionId: request.referencePlanVersion },
                    { status: 'APPROVED' }
                );
            }
            break;

        case 'REJECT':
            request.approvals.push({
                approver,
                userRole: role,
                decision: 'REJECT',
                comment,
                timestamp: new Date()
            });
            request.status = 'REJECTED';
            request.resolvedBy = approver;
            request.resolvedAt = new Date();

            // Update plan version status
            await PlanVersion.updateOne(
                { versionId: request.referencePlanVersion },
                { status: 'REJECTED' }
            );
            break;

        case 'OVERRIDE':
            // Check if override is allowed
            const canOverride = ['SUPER_ADMIN', 'ADMIN'].includes(role);
            if (!canOverride) {
                // Escalate instead
                request.status = 'ESCALATED';
                request.escalationHistory.push({
                    fromRole: role,
                    toRole: 'SUPER_ADMIN',
                    reason: overrideReason || 'Override requested',
                    timestamp: new Date()
                });

                // Add SUPER_ADMIN to required approvals if not present
                if (!request.requiredApprovals.find(r => r.role === 'SUPER_ADMIN')) {
                    request.requiredApprovals.push({
                        role: 'SUPER_ADMIN',
                        count: 1,
                        fulfilled: false,
                        fulfilledBy: []
                    });
                }
            } else {
                // Allow override
                request.approvals.push({
                    approver,
                    userRole: role,
                    decision: 'OVERRIDE',
                    comment: overrideReason || comment,
                    timestamp: new Date()
                });
                request.overrideInfo = {
                    isOverride: true,
                    overrideReason: overrideReason || comment,
                    overrideApprovedBy: approver,
                    overrideExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h expiry
                };
                request.status = 'APPROVED';
                request.resolvedBy = approver;
                request.resolvedAt = new Date();
            }
            break;

        case 'REQUEST_CHANGE':
            request.approvals.push({
                approver,
                userRole: role,
                decision: 'REQUEST_CHANGE',
                comment,
                timestamp: new Date()
            });
            // Keep status as PENDING but notify submitter
            break;
    }

    await request.save();

    // Write audit
    await writeAudit({
        requestId,
        planId: request.referencePlanId,
        versionId: request.referencePlanVersion,
        action: decision === 'OVERRIDE' && !['SUPER_ADMIN', 'ADMIN'].includes(role) ? 'ESCALATE' : decision,
        user: approver,
        role,
        comment,
        previousStatus,
        newStatus: request.status
    });

    // Emit events
    emitApprovalEvent(`approval:request:${requestId}`, {
        type: 'DECISION',
        decision,
        approver,
        newStatus: request.status
    });

    // Notify submitter
    emitApprovalEvent(`approval:user:${request.submitter}`, {
        type: 'STATUS_CHANGE',
        requestId,
        newStatus: request.status,
        decision
    });

    // Metrics
    if (metrics && request.status === 'APPROVED') {
        metrics.recordApprovalApproved();
    }

    return request;
}


/**
 * Apply an approved plan version
 */
async function applyPlanVersion(requestId, user, role) {
    const request = await ApprovalRequest.findOne({ requestId });
    if (!request) throw new Error(`Request not found: ${requestId}`);

    if (request.status !== 'APPROVED') {
        throw new Error(`Request ${requestId} is not approved (status: ${request.status})`);
    }

    // Get the plan version
    const planVersion = await PlanVersion.findOne({ versionId: request.referencePlanVersion });
    if (!planVersion) throw new Error(`Plan version not found: ${request.referencePlanVersion}`);

    // Mark previous live version as superseded
    await PlanVersion.updateMany(
        { planId: planVersion.planId, isLive: true },
        { isLive: false, status: 'SUPERSEDED' }
    );

    // Mark this version as live
    planVersion.isLive = true;
    planVersion.status = 'APPROVED';
    await planVersion.save();

    // Update request
    request.status = 'APPLIED';
    request.appliedAt = new Date();
    request.appliedBy = user;
    await request.save();

    // Write audit
    await writeAudit({
        requestId,
        planId: planVersion.planId,
        versionId: planVersion.versionId,
        action: 'APPLY',
        user,
        role,
        comment: `Applied plan version ${planVersion.versionNumber} as live`
    });

    // Emit events
    emitApprovalEvent('approval:plans', {
        type: 'PLAN_APPLIED',
        planId: planVersion.planId,
        versionId: planVersion.versionId,
        versionNumber: planVersion.versionNumber
    });

    logger.info(`Applied plan version ${planVersion.versionId} as live`);

    return { request, planVersion };
}

/**
 * Get request details with audit trail
 */
async function getRequestDetails(requestId) {
    const request = await ApprovalRequest.findOne({ requestId }).lean();
    if (!request) return null;

    const audits = await ApprovalAudit.find({ requestId })
        .sort({ timestamp: -1 })
        .lean();

    const planVersion = await PlanVersion.findOne({
        versionId: request.referencePlanVersion
    }).lean();

    let baselineVersion = null;
    if (request.baselinePlanVersion) {
        baselineVersion = await PlanVersion.findOne({
            versionId: request.baselinePlanVersion
        }).lean();
    }

    return {
        request,
        audits,
        planVersion,
        baselineVersion
    };
}

/**
 * Get plan versions
 */
async function getPlanVersions(planId) {
    return PlanVersion.find({ planId })
        .sort({ versionNumber: -1 })
        .lean();
}

/**
 * Write audit entry
 */
async function writeAudit({
    requestId,
    planId,
    versionId,
    action,
    user,
    role,
    comment,
    deltaSnapshot,
    previousStatus,
    newStatus,
    policyResults,
    metadata
}) {
    const audit = new ApprovalAudit({
        auditId: `AUD-${Date.now()}-${uuidv4().slice(0, 4)}`,
        requestId,
        planId,
        versionId,
        action,
        user,
        role,
        comment,
        deltaSnapshot,
        previousStatus,
        newStatus,
        policyResults,
        metadata
    });
    await audit.save();
    return audit;
}

/**
 * Emit approval event via socket
 */
function emitApprovalEvent(room, payload) {
    try {
        const { getIO } = require('./socketServer');
        const io = getIO();
        if (io) {
            io.to(room).emit('approval:event', {
                timestamp: new Date().toISOString(),
                ...payload
            });
        }
    } catch (e) {
        logger.debug('Socket not available for approval event');
    }
}

/**
 * Get all policies
 */
async function getPolicies(activeOnly = true) {
    const query = activeOnly ? { active: true } : {};
    return ApprovalPolicy.find(query).sort({ priority: -1 }).lean();
}

/**
 * Create or update policy
 */
async function upsertPolicy(policyData, user) {
    const { policyId, ...data } = policyData;

    const policy = await ApprovalPolicy.findOneAndUpdate(
        { policyId },
        { ...data, policyId, updatedBy: user },
        { upsert: true, new: true }
    );

    await writeAudit({
        requestId: `POLICY-${policyId}`,
        action: 'POLICY_EVALUATED',
        user,
        comment: `Policy ${policyId} updated`,
        metadata: { policyId }
    });

    return policy;
}

/**
 * Get audit trail for a request
 */
async function getAuditTrail(requestId) {
    return ApprovalAudit.find({ requestId })
        .sort({ timestamp: -1 })
        .lean();
}

/**
 * Cancel a pending request
 */
async function cancelRequest(requestId, user, role, reason) {
    const request = await ApprovalRequest.findOne({ requestId });
    if (!request) throw new Error(`Request not found: ${requestId}`);

    if (!['PENDING', 'ESCALATED'].includes(request.status)) {
        throw new Error(`Cannot cancel request with status: ${request.status}`);
    }

    // Only submitter or admin can cancel
    if (request.submitter !== user && !['ADMIN', 'SUPER_ADMIN'].includes(role)) {
        throw new Error('Only submitter or admin can cancel this request');
    }

    const previousStatus = request.status;
    request.status = 'CANCELLED';
    request.resolvedBy = user;
    request.resolvedAt = new Date();
    await request.save();

    await writeAudit({
        requestId,
        planId: request.referencePlanId,
        action: 'CANCEL',
        user,
        role,
        comment: reason,
        previousStatus,
        newStatus: 'CANCELLED'
    });

    return request;
}

module.exports = {
    createApprovalRequest,
    listPendingRequests,
    submitDecision,
    applyPlanVersion,
    getRequestDetails,
    getPlanVersions,
    evaluatePolicies,
    getPolicies,
    upsertPolicy,
    getAuditTrail,
    cancelRequest,
    writeAudit,
    emitApprovalEvent,
    // Expose for testing
    evaluateExpression,
    extractPolicyContext
};
