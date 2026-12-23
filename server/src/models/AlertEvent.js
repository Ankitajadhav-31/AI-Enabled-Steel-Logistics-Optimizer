/**
 * AlertEvent Model
 * Immutable alert events with deduplication and escalation tracking
 */

const mongoose = require('mongoose');

const alertEventSchema = new mongoose.Schema({
    eventId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    ruleId: {
        type: String,
        required: true,
        index: true
    },
    alertKey: {
        type: String,
        required: true,
        index: true
    },
    type: {
        type: String,
        enum: ['PORT_CONGESTION', 'RAKE_CONGESTION', 'PLANT_STOCK', 'VESSEL_DELAY', 'DEMURRAGE', 'PLAN_DEVIATION'],
        required: true,
        index: true
    },
    severity: {
        type: String,
        enum: ['INFO', 'WARN', 'CRITICAL'],
        required: true,
        index: true
    },
    status: {
        type: String,
        enum: ['OPEN', 'ACKED', 'RESOLVED', 'SUPPRESSED'],
        default: 'OPEN',
        index: true
    },
    title: {
        type: String,
        required: true
    },
    message: String,
    payload: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    firstSeen: {
        type: Date,
        default: Date.now,
        index: true
    },
    lastSeen: {
        type: Date,
        default: Date.now
    },
    count: {
        type: Number,
        default: 1
    },
    escalationState: {
        level: { type: Number, default: 0 },
        lastEscalatedAt: Date,
        nextEscalationAt: Date
    },
    relatedRunId: String,
    planId: String,
    versionId: String,
    resourceId: String,
    suppressedUntil: Date,
    resolvedAt: Date,
    resolvedBy: String,
    ackedAt: Date,
    ackedBy: String,
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

// Compound indexes
alertEventSchema.index({ status: 1, firstSeen: -1 });
alertEventSchema.index({ type: 1, status: 1, firstSeen: -1 });
alertEventSchema.index({ severity: 1, status: 1, firstSeen: -1 });
alertEventSchema.index({ resourceId: 1, status: 1 });
alertEventSchema.index({ planId: 1, status: 1 });
alertEventSchema.index({ alertKey: 1, firstSeen: -1 });

// Static methods
alertEventSchema.statics.findOpen = function (filters = {}) {
    const query = { status: 'OPEN', ...filters };
    return this.find(query).sort({ firstSeen: -1 });
};

alertEventSchema.statics.findByResource = function (resourceId, status = null) {
    const query = { resourceId };
    if (status) query.status = status;
    return this.find(query).sort({ firstSeen: -1 });
};

alertEventSchema.statics.findByPlan = function (planId, status = null) {
    const query = { planId };
    if (status) query.status = status;
    return this.find(query).sort({ firstSeen: -1 });
};

alertEventSchema.statics.getStats = function (dateRange = {}) {
    const pipeline = [
        {
            $match: {
                ...(dateRange.start && { firstSeen: { $gte: new Date(dateRange.start) } }),
                ...(dateRange.end && { firstSeen: { $lte: new Date(dateRange.end) } })
            }
        },
        {
            $group: {
                _id: { type: '$type', severity: '$severity', status: '$status' },
                count: { $sum: 1 },
                avgResolutionTimeMs: {
                    $avg: {
                        $cond: [
                            { $ne: ['$resolvedAt', null] },
                            { $subtract: ['$resolvedAt', '$firstSeen'] },
                            null
                        ]
                    }
                }
            }
        }
    ];
    return this.aggregate(pipeline);
};

// Instance methods
alertEventSchema.methods.canEscalate = function () {
    return this.status === 'OPEN' &&
        this.escalationState.nextEscalationAt &&
        new Date() >= this.escalationState.nextEscalationAt;
};

alertEventSchema.methods.isSuppressed = function () {
    return this.suppressedUntil && new Date() < this.suppressedUntil;
};

module.exports = mongoose.model('AlertEvent', alertEventSchema);
