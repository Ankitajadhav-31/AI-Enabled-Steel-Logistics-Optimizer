const mongoose = require('mongoose');

const lighteringRuleSchema = new mongoose.Schema({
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
    description: {
        type: String,
        required: true,
        trim: true
    },
    shallowPortCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true,
        comment: 'The shallow port requiring lightering (e.g., HALDIA)'
    },
    requiredPrePorts: [{
        type: String,
        uppercase: true,
        comment: 'Deep-water ports allowed before shallow port'
    }],
    minPreDischargeFraction: {
        type: Number,
        required: true,
        min: 0,
        max: 1,
        comment: 'Minimum fraction of cargo to discharge at deep port (0.2 = 20%)'
    },
    vesselTypes: [{
        type: String,
        uppercase: true,
        comment: 'Vessel types this rule applies to'
    }],
    appliesToLanes: [{
        type: String,
        uppercase: true,
        comment: 'Trade lanes this rule applies to'
    }],
    enforcement: {
        type: String,
        enum: ['HARD', 'SOFT'],
        required: true,
        default: 'HARD'
    },
    overridable: {
        type: Boolean,
        default: true
    },
    penaltyInr: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Penalty for SOFT rule violations'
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
        default: 100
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
lighteringRuleSchema.index({ shallowPortCode: 1, isActive: 1, effectiveFrom: -1 });
lighteringRuleSchema.index({ vesselTypes: 1, appliesToLanes: 1 });

// Static method to get active rules for a shallow port
lighteringRuleSchema.statics.getActiveRulesForPort = async function (portCode, asOfDate = new Date()) {
    return this.find({
        shallowPortCode: portCode.toUpperCase(),
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ priority: -1, effectiveFrom: -1 });
};

// Static method to get applicable rules for vessel/lane
lighteringRuleSchema.statics.getApplicableRules = async function (vesselType, lane, asOfDate = new Date()) {
    const rules = await this.find({
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ priority: -1, effectiveFrom: -1 });

    // Filter by vessel type and lane
    return rules.filter(rule => {
        const matchesVessel = rule.vesselTypes.length === 0 ||
            rule.vesselTypes.includes(vesselType?.toUpperCase());
        const matchesLane = rule.appliesToLanes.length === 0 ||
            rule.appliesToLanes.includes(lane?.toUpperCase());
        return matchesVessel && matchesLane;
    });
};

// Method to check if lightering requirement is satisfied
lighteringRuleSchema.methods.checkLighteringCompliance = function (vesselCalls, totalCargo) {
    const shallowPortIndex = vesselCalls.findIndex(
        call => call.portCode?.toUpperCase() === this.shallowPortCode
    );

    if (shallowPortIndex === -1) {
        return { compliant: true, message: 'Shallow port not in sequence' };
    }

    // Check if there's a valid pre-port before the shallow port
    const prePortCalls = vesselCalls.slice(0, shallowPortIndex);
    const validPrePorts = prePortCalls.filter(call =>
        this.requiredPrePorts.includes(call.portCode?.toUpperCase())
    );

    if (validPrePorts.length === 0) {
        return {
            compliant: false,
            message: `No valid deep-water port found before ${this.shallowPortCode}. Required: ${this.requiredPrePorts.join(', ')}`
        };
    }

    // Check discharge fraction
    const totalPreDischarge = validPrePorts.reduce((sum, call) => sum + (call.dischargeTons || 0), 0);
    const requiredMinDischarge = totalCargo * this.minPreDischargeFraction;

    if (totalPreDischarge < requiredMinDischarge) {
        return {
            compliant: false,
            message: `Insufficient pre-discharge at deep ports. Required: ${(this.minPreDischargeFraction * 100).toFixed(1)}% (${requiredMinDischarge.toFixed(0)} tons), Actual: ${totalPreDischarge.toFixed(0)} tons`
        };
    }

    return {
        compliant: true,
        message: 'Lightering requirement satisfied',
        preDischargeAmount: totalPreDischarge,
        preDischargePercentage: (totalPreDischarge / totalCargo * 100).toFixed(1)
    };
};

module.exports = mongoose.model('LighteringRule', lighteringRuleSchema);
