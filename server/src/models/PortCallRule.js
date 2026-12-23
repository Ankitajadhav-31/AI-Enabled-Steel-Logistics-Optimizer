const mongoose = require('mongoose');

const portCallRuleSchema = new mongoose.Schema({
    ruleId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        index: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    maxPortCalls: {
        type: Number,
        required: true,
        min: 1,
        comment: 'Maximum number of port calls allowed'
    },
    scope: {
        lanes: [{
            type: String,
            uppercase: true,
            comment: 'Lane codes (e.g., AUS-IND, SA-IND)'
        }],
        vesselTypes: [{
            type: String,
            uppercase: true,
            comment: 'Vessel types (e.g., CAPE, PANAMAX)'
        }],
        portCodes: [{
            type: String,
            uppercase: true,
            comment: 'Specific ports this rule applies to'
        }]
    },
    overridable: {
        type: Boolean,
        default: true,
        comment: 'Whether this rule can be overridden with approval'
    },
    penaltyInr: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Penalty for soft violations (INR)'
    },
    enforcement: {
        type: String,
        enum: ['HARD', 'SOFT'],
        required: true,
        default: 'HARD'
    },
    effectiveFrom: {
        type: Date,
        required: true,
        index: true
    },
    effectiveTo: {
        type: Date,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    },
    priority: {
        type: Number,
        default: 100,
        comment: 'Higher priority rules override lower priority (higher number = higher priority)'
    },
    notes: {
        type: String,
        trim: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// Compound indexes
portCallRuleSchema.index({ isActive: 1, effectiveFrom: -1, priority: -1 });
portCallRuleSchema.index({ 'scope.lanes': 1, 'scope.vesselTypes': 1 });

// Static method to get applicable rule for a vessel/lane
portCallRuleSchema.statics.getApplicableRule = async function (vesselType, lane, asOfDate = new Date()) {
    const rules = await this.find({
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ priority: -1, effectiveFrom: -1 });

    // Find most specific matching rule
    for (const rule of rules) {
        const matchesLane = rule.scope.lanes.length === 0 ||
            rule.scope.lanes.includes(lane?.toUpperCase());
        const matchesVessel = rule.scope.vesselTypes.length === 0 ||
            rule.scope.vesselTypes.includes(vesselType?.toUpperCase());

        if (matchesLane && matchesVessel) {
            return rule;
        }
    }

    return null;
};

module.exports = mongoose.model('PortCallRule', portCallRuleSchema);
