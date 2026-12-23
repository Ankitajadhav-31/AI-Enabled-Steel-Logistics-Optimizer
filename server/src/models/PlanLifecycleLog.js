/**
 * PlanLifecycleLog Model - Per-version lifecycle events
 */

const mongoose = require('mongoose');

const planLifecycleLogSchema = new mongoose.Schema({
    eventId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    planId: {
        type: String,
        required: true,
        index: true
    },
    versionId: {
        type: String,
        required: true,
        index: true
    },
    fromState: {
        type: String,
        required: true
    },
    toState: {
        type: String,
        required: true,
        index: true
    },
    triggeredBy: {
        type: String,
        required: true,
        index: true
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    reason: String,
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: false
});

// Compound indexes
planLifecycleLogSchema.index({ planId: 1, timestamp: -1 });
planLifecycleLogSchema.index({ versionId: 1, timestamp: -1 });
planLifecycleLogSchema.index({ triggeredBy: 1, timestamp: -1 });
planLifecycleLogSchema.index({ toState: 1, timestamp: -1 });

// Static methods
planLifecycleLogSchema.statics.findByPlan = function (planId, options = {}) {
    const query = { planId };
    if (options.fromDate) query.timestamp = { $gte: new Date(options.fromDate) };
    if (options.toDate) query.timestamp = { ...query.timestamp, $lte: new Date(options.toDate) };
    return this.find(query).sort({ timestamp: -1 });
};

planLifecycleLogSchema.statics.findByVersion = function (versionId) {
    return this.find({ versionId }).sort({ timestamp: -1 });
};

planLifecycleLogSchema.statics.getTransitionStats = function (dateRange = {}) {
    const pipeline = [
        {
            $match: {
                ...(dateRange.start && { timestamp: { $gte: new Date(dateRange.start) } }),
                ...(dateRange.end && { timestamp: { $lte: new Date(dateRange.end) } })
            }
        },
        {
            $group: {
                _id: { from: '$fromState', to: '$toState' },
                count: { $sum: 1 },
                avgDurationMs: { $avg: '$metadata.durationMs' }
            }
        },
        { $sort: { count: -1 } }
    ];
    return this.aggregate(pipeline);
};

module.exports = mongoose.model('PlanLifecycleLog', planLifecycleLogSchema);
