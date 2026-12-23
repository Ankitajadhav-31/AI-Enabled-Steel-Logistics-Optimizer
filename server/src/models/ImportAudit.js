const mongoose = require('mongoose');

const importAuditSchema = new mongoose.Schema({
    importId: {
        type: String,
        required: true,
        index: true,
        ref: 'ExternalImport'
    },
    event: {
        type: String,
        required: true,
        enum: ['UPLOAD', 'VALIDATION', 'APPLY', 'ROW_ERROR', 'SAP_PULL', 'DEDUPE_SKIP', 'TRANSFORM', 'RETRY'],
        index: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    meta: {
        type: mongoose.Schema.Types.Mixed,
        comment: 'Additional metadata (row numbers, field names, values, etc.)'
    },
    severity: {
        type: String,
        enum: ['INFO', 'WARNING', 'ERROR', 'SUCCESS'],
        default: 'INFO',
        index: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: false
});

// Indexes
importAuditSchema.index({ importId: 1, timestamp: -1 });
importAuditSchema.index({ event: 1, timestamp: -1 });
importAuditSchema.index({ severity: 1, timestamp: -1 });

// Static method to log event
importAuditSchema.statics.logEvent = async function (importId, event, message, meta = {}, severity = 'INFO', userId = null) {
    return this.create({
        importId,
        event,
        message,
        meta,
        severity,
        userId
    });
};

// Static method to get audit trail for import
importAuditSchema.statics.getAuditTrail = async function (importId, options = {}) {
    const query = { importId };

    if (options.event) {
        query.event = options.event;
    }

    if (options.severity) {
        query.severity = options.severity;
    }

    return this.find(query)
        .sort({ timestamp: options.ascending ? 1 : -1 })
        .limit(options.limit || 1000)
        .lean();
};

// Static method to get error summary
importAuditSchema.statics.getErrorSummary = async function (importId) {
    return this.aggregate([
        {
            $match: {
                importId,
                severity: 'ERROR'
            }
        },
        {
            $group: {
                _id: '$event',
                count: { $sum: 1 },
                messages: { $push: '$message' }
            }
        }
    ]);
};

// Static method to cleanup old audits
importAuditSchema.statics.cleanupOldAudits = async function (daysToKeep = 90) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await this.deleteMany({
        timestamp: { $lt: cutoffDate }
    });

    return result.deletedCount;
};

module.exports = mongoose.model('ImportAudit', importAuditSchema);
