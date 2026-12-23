/**
 * ApprovalAudit Model
 * 
 * Audit trail for all approval workflow actions
 */

const mongoose = require('mongoose');

const approvalAuditSchema = new mongoose.Schema({
    auditId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    requestId: {
        type: String,
        required: true,
        index: true
    },
    planId: String,
    versionId: String,
    action: {
        type: String,
        enum: [
            'SUBMIT',
            'APPROVE',
            'REJECT',
            'ESCALATE',
            'OVERRIDE',
            'APPLY',
            'CANCEL',
            'EXPIRE',
            'REQUEST_CHANGE',
            'RESUBMIT',
            'POLICY_EVALUATED',
            'VERSION_CREATED'
        ],
        required: true
    },
    user: {
        type: String,
        required: true
    },
    role: String,
    comment: String,
    deltaSnapshot: mongoose.Schema.Types.Mixed,
    previousStatus: String,
    newStatus: String,
    policyResults: [{
        policyId: String,
        ruleName: String,
        result: String
    }],
    ipAddress: String,
    userAgent: String,
    metadata: mongoose.Schema.Types.Mixed
}, {
    timestamps: { createdAt: 'timestamp', updatedAt: false }
});

// Indexes
approvalAuditSchema.index({ timestamp: -1 });
approvalAuditSchema.index({ user: 1, timestamp: -1 });
approvalAuditSchema.index({ action: 1 });
approvalAuditSchema.index({ planId: 1, timestamp: -1 });

module.exports = mongoose.model('ApprovalAudit', approvalAuditSchema);
