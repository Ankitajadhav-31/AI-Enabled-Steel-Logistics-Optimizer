/**
 * ApprovalRequest Model
 * 
 * Tracks plan submissions and exception requests through approval workflow
 */

const mongoose = require('mongoose');

const approvalEntrySchema = new mongoose.Schema({
    approver: { type: String, required: true },
    userRole: { type: String, required: true },
    decision: {
        type: String,
        enum: ['APPROVE', 'REJECT', 'REQUEST_CHANGE', 'OVERRIDE'],
        required: true
    },
    comment: String,
    timestamp: { type: Date, default: Date.now }
}, { _id: false });

const requiredApprovalSchema = new mongoose.Schema({
    role: { type: String, required: true },
    count: { type: Number, default: 1 },
    threshold: Number,
    fulfilled: { type: Boolean, default: false },
    fulfilledBy: [String],
    fulfilledAt: Date
}, { _id: false });

const approvalRequestSchema = new mongoose.Schema({
    requestId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    type: {
        type: String,
        enum: ['PLAN_SUBMISSION', 'EXCEPTION', 'OVERRIDE_REQUEST', 'CONTINGENCY'],
        required: true
    },
    referencePlanId: {
        type: String,
        required: true,
        index: true
    },
    referencePlanVersion: {
        type: String,
        required: true
    },
    baselinePlanVersion: String,
    submitter: {
        type: String,
        required: true
    },
    submitterRole: String,
    description: String,
    status: {
        type: String,
        enum: ['PENDING', 'APPROVED', 'REJECTED', 'ESCALATED', 'APPLIED', 'CANCELLED', 'EXPIRED'],
        default: 'PENDING',
        index: true
    },
    approvals: [approvalEntrySchema],
    requiredApprovals: [requiredApprovalSchema],
    requiredApprovalsCount: {
        type: Number,
        default: 1
    },
    currentApprovalCount: {
        type: Number,
        default: 0
    },
    resolvedBy: String,
    resolvedAt: Date,
    appliedAt: Date,
    appliedBy: String,
    attachments: [{
        name: String,
        url: String,
        type: String,
        uploadedAt: Date
    }],
    policiesApplied: [{
        policyId: String,
        ruleName: String,
        result: String,
        details: String
    }],
    policyViolations: [String],
    escalationHistory: [{
        fromRole: String,
        toRole: String,
        reason: String,
        timestamp: Date
    }],
    overrideInfo: {
        isOverride: { type: Boolean, default: false },
        overrideReason: String,
        overrideApprovedBy: String,
        overrideExpiresAt: Date
    },
    meta: {
        computedCostDeltaPercent: Number,
        computedCostDeltaInr: Number,
        baselineCostInr: Number,
        newCostInr: Number,
        suggestedEscalation: String,
        policyViolations: [String],
        riskScore: Number
    },
    expiresAt: Date,
    priority: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
        default: 'MEDIUM'
    },
    tags: [String]
}, {
    timestamps: true
});

// Indexes
approvalRequestSchema.index({ submitter: 1, status: 1 });
approvalRequestSchema.index({ 'requiredApprovals.role': 1, status: 1 });
approvalRequestSchema.index({ createdAt: -1 });
approvalRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('ApprovalRequest', approvalRequestSchema);
