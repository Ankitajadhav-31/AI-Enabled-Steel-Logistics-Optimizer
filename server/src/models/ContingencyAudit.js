/**
 * ContingencyAudit Model
 * 
 * Audit log for contingency decisions and approvals
 */

const mongoose = require('mongoose');

const contingencyAuditSchema = new mongoose.Schema({
    auditId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    setId: {
        type: String,
        index: true
    },
    optionId: {
        type: String,
        index: true
    },
    user: {
        type: String,
        required: true
    },
    userRole: String,
    action: {
        type: String,
        enum: [
            'SET_CREATED',
            'CANDIDATES_GENERATED',
            'FAST_RUN_STARTED',
            'FAST_RUN_COMPLETE',
            'FULL_RUN_STARTED',
            'FULL_RUN_COMPLETE',
            'OPTION_VIEWED',
            'OPTION_COMPARED',
            'OPTION_APPLIED',
            'OPTION_REJECTED',
            'OPTION_QUEUED',
            'APPROVAL_REQUESTED',
            'APPROVAL_GRANTED',
            'APPROVAL_DENIED',
            'EXPORT_CSV',
            'EXPORT_PDF',
            'POLICY_OVERRIDE',
            'MANUAL_RECALCULATE'
        ],
        required: true
    },
    details: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    ipAddress: String,
    userAgent: String,
    notes: String
}, {
    timestamps: true
});

// Indexes
contingencyAuditSchema.index({ createdAt: -1 });
contingencyAuditSchema.index({ user: 1, createdAt: -1 });
contingencyAuditSchema.index({ action: 1 });

module.exports = mongoose.model('ContingencyAudit', contingencyAuditSchema);
