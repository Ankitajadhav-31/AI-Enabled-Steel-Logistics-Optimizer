/**
 * BusinessRule Model
 * Centralized, auditable, versioned business rules
 */

const mongoose = require('mongoose');

const escalationSchema = new mongoose.Schema({
    role: { type: String, required: true },
    afterMinutes: { type: Number, default: 5 },
    autoNotify: { type: Boolean, default: true }
}, { _id: false });

const businessRuleSchema = new mongoose.Schema({
    ruleId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    description: String,

    type: {
        type: String,
        enum: [
            'SEQUENCE_RULE',      // e.g., Haldia-second
            'OPERATIONAL_LIMIT',  // e.g., Max port calls
            'RESOURCE',           // e.g., Min rakes per day
            'RAIL_RESTRICTION',   // e.g., Night load restrictions
            'STORAGE',            // e.g., Storage safety margin
            'APPROVAL_TRIGGER',   // e.g., Delay threshold
            'APPROVAL_POLICY',    // e.g., Auto-approve threshold
            'COST_LIMIT',         // e.g., Cost thresholds
            'QUALITY',            // e.g., Quality constraints
            'CUSTOM'
        ],
        required: true
    },

    enabled: { type: Boolean, default: true },

    scope: {
        type: String,
        enum: ['GLOBAL', 'PLAN', 'PORT', 'VESSEL', 'PLANT', 'SCHEDULE'],
        default: 'GLOBAL'
    },

    // DSL expression (JSON)
    expression: { type: mongoose.Schema.Types.Mixed, required: true },

    // Severity when rule matches
    severityDefault: {
        type: String,
        enum: ['INFO', 'WARN', 'CRITICAL', 'BLOCKER'],
        default: 'WARN'
    },

    // Hard vs Soft rule
    enforcement: {
        type: String,
        enum: ['HARD', 'SOFT'],
        default: 'SOFT'
    },

    // Escalation chain
    escalation: [escalationSchema],

    // Cooldown to prevent repeated alerts
    cooldownMins: { type: Number, default: 30 },

    // Active version pointer
    activeVersionId: String,

    // Metadata
    createdBy: { type: String, required: true },
    updatedBy: String,
    tags: [String],

    // Metrics configuration
    metricsEnabled: { type: Boolean, default: true }
}, {
    timestamps: true
});

// Indexes
businessRuleSchema.index({ type: 1, enabled: 1 });
businessRuleSchema.index({ scope: 1 });
businessRuleSchema.index({ 'tags': 1 });

module.exports = mongoose.model('BusinessRule', businessRuleSchema);
