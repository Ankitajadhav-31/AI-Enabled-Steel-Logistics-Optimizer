/**
 * ApprovalPolicy Model
 * 
 * Defines approval rules and thresholds for plan submissions
 */

const mongoose = require('mongoose');

const ruleSchema = new mongoose.Schema({
    name: { type: String, required: true },
    expression: {
        lhs: String,
        op: String,
        rhs: mongoose.Schema.Types.Mixed,
        and: {
            lhs: String,
            op2: String,
            rhs2: mongoose.Schema.Types.Mixed
        }
    },
    type: {
        type: String,
        enum: ['ALLOW', 'ESCALATE', 'REQUIRE_SUPER', 'VIOLATION', 'REJECT'],
        required: true
    },
    description: String,
    requiredApprovals: [{
        role: String,
        count: { type: Number, default: 1 }
    }],
    escalationRole: String,
    evidenceKeys: [String]
}, { _id: false });

const approvalPolicySchema = new mongoose.Schema({
    policyId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    name: {
        type: String,
        required: true
    },
    description: String,
    rules: [ruleSchema],
    active: {
        type: Boolean,
        default: true
    },
    priority: {
        type: Number,
        default: 0
    },
    createdBy: String,
    updatedBy: String
}, {
    timestamps: true
});

// Indexes
approvalPolicySchema.index({ active: 1 });
approvalPolicySchema.index({ priority: -1 });

module.exports = mongoose.model('ApprovalPolicy', approvalPolicySchema);
