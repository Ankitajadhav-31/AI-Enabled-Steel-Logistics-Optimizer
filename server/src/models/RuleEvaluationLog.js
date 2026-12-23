/**
 * RuleEvaluationLog Model
 * Logs all rule evaluations for audit and analysis
 */

const mongoose = require('mongoose');

const ruleEvaluationLogSchema = new mongoose.Schema({
    logId: { type: String, required: true, unique: true, index: true },
    ruleId: { type: String, required: true, index: true },
    versionId: { type: String, required: true },

    // Context
    contextType: {
        type: String,
        enum: ['PLAN', 'PORT', 'VESSEL', 'PLANT', 'SCHEDULE', 'SIMULATION', 'MANUAL'],
        required: true
    },
    contextId: { type: String, index: true },

    // Evaluation timing
    evaluatedAt: { type: Date, default: Date.now, index: true },
    durationMs: Number,

    // Result
    result: {
        matched: { type: Boolean, required: true },
        score: Number,
        evidence: mongoose.Schema.Types.Mixed,
        errorMessage: String
    },

    // Input snapshot (for debugging/audit)
    inputSnapshot: mongoose.Schema.Types.Mixed,

    // Who triggered
    evaluatedBy: String,
    triggerSource: {
        type: String,
        enum: ['API', 'SCHEDULER', 'OPTIMIZER', 'ALERT', 'MANUAL', 'CRON'],
        default: 'API'
    },

    // Override applied
    overrideApplied: { type: Boolean, default: false },
    overrideId: String,

    // Alert created
    alertCreated: { type: Boolean, default: false },
    alertId: String
}, {
    timestamps: true
});

// Indexes for queries and retention
ruleEvaluationLogSchema.index({ ruleId: 1, evaluatedAt: -1 });
ruleEvaluationLogSchema.index({ contextType: 1, contextId: 1 });
ruleEvaluationLogSchema.index({ 'result.matched': 1, evaluatedAt: -1 });
ruleEvaluationLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 }); // 90 days TTL

module.exports = mongoose.model('RuleEvaluationLog', ruleEvaluationLogSchema);
