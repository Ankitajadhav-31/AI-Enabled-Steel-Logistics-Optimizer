/**
 * AlertRule Model
 * Configurable alert rules with conditions
 */

const mongoose = require('mongoose');

const alertRuleSchema = new mongoose.Schema({
    ruleId: {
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
    type: {
        type: String,
        enum: ['PORT_CONGESTION', 'RAKE_CONGESTION', 'PLANT_STOCK', 'VESSEL_DELAY', 'DEMURRAGE', 'PLAN_DEVIATION'],
        required: true,
        index: true
    },
    severity: {
        type: String,
        enum: ['INFO', 'WARN', 'CRITICAL'],
        required: true
    },
    enabled: {
        type: Boolean,
        default: true,
        index: true
    },
    conditions: [{
        field: {
            type: String,
            required: true
        },
        operator: {
            type: String,
            enum: ['gt', 'gte', 'lt', 'lte', 'eq', 'ne', 'in', 'nin', 'exists'],
            required: true
        },
        value: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        }
    }],
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

// Indexes
alertRuleSchema.index({ type: 1, enabled: 1 });
alertRuleSchema.index({ enabled: 1, createdAt: -1 });

// Static methods
alertRuleSchema.statics.findEnabled = function (type = null) {
    const query = { enabled: true };
    if (type) query.type = type;
    return this.find(query);
};

alertRuleSchema.statics.findByType = function (type) {
    return this.find({ type });
};

module.exports = mongoose.model('AlertRule', alertRuleSchema);
