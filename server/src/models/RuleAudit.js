/**
 * RuleAudit Model
 * Audit trail for all rule changes
 */

const mongoose = require('mongoose');

const ruleAuditSchema = new mongoose.Schema({
    auditId: { type: String, required: true, unique: true, index: true },
    ruleId: { type: String, required: true, index: true },
    versionId: String,

    action: {
        type: String,
        enum: [
            'CREATE',
            'UPDATE',
            'ACTIVATE',
            'DEACTIVATE',
            'RETIRE',
            'DELETE',
            'SIMULATE',
            'EVALUATE',
            'OVERRIDE_CREATE',
            'OVERRIDE_EXPIRE',
            'ENABLE',
            'DISABLE'
        ],
        required: true
    },

    userId: { type: String, required: true },
    userRole: String,

    timestamp: { type: Date, default: Date.now, index: true },

    // Change details
    diff: {
        before: mongoose.Schema.Types.Mixed,
        after: mongoose.Schema.Types.Mixed,
        fieldsChanged: [String]
    },

    // Context
    contextId: String,
    contextType: String,

    // Override details
    overrideDetails: {
        reason: String,
        allowUntil: Date,
        overrideId: String
    },

    // IP and session
    ipAddress: String,
    sessionId: String,

    // Notes
    notes: String
}, {
    timestamps: true
});

// Indexes
ruleAuditSchema.index({ ruleId: 1, timestamp: -1 });
ruleAuditSchema.index({ userId: 1, timestamp: -1 });
ruleAuditSchema.index({ action: 1, timestamp: -1 });

module.exports = mongoose.model('RuleAudit', ruleAuditSchema);
