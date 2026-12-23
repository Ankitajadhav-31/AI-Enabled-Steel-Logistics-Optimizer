const mongoose = require('mongoose');

const sequenceRuleSchema = new mongoose.Schema({
    sequenceId: {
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
    portCode: {
        type: String,
        uppercase: true,
        trim: true,
        comment: 'Port code this rule applies to (e.g., HALDIA)'
    },
    requiredPosition: {
        type: Number,
        min: 1,
        comment: 'Required position in sequence (1-based index)'
    },
    criteria: {
        type: String,
        trim: true,
        comment: 'Text description of sequencing criteria'
    },
    appliesWhen: {
        minPorts: {
            type: Number,
            min: 1,
            comment: 'Minimum number of ports for rule to apply'
        },
        maxPorts: {
            type: Number,
            comment: 'Maximum number of ports for rule to apply'
        },
        vesselTypes: [{
            type: String,
            uppercase: true
        }],
        lanes: [{
            type: String,
            uppercase: true
        }],
        conditions: {
            type: Map,
            of: mongoose.Schema.Types.Mixed,
            comment: 'Additional conditions as key-value pairs'
        }
    },
    overridable: {
        type: Boolean,
        default: false,
        comment: 'Whether this sequencing rule can be overridden'
    },
    enforcement: {
        type: String,
        enum: ['HARD', 'SOFT'],
        required: true,
        default: 'HARD'
    },
    penaltyInr: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Penalty for soft violations (INR)'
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
sequenceRuleSchema.index({ portCode: 1, isActive: 1, effectiveFrom: -1 });
sequenceRuleSchema.index({ isActive: 1, priority: -1 });

// Static method to get active sequence rules
sequenceRuleSchema.statics.getActiveRules = async function (asOfDate = new Date()) {
    return this.find({
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ priority: -1, effectiveFrom: -1 });
};

// Static method to get rules for specific port
sequenceRuleSchema.statics.getRulesForPort = async function (portCode, asOfDate = new Date()) {
    return this.find({
        portCode: portCode.toUpperCase(),
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ priority: -1 });
};

// Method to check if rule applies to a sequence
sequenceRuleSchema.methods.appliesTo = function (sequence, vesselType, lane) {
    const { appliesWhen } = this;

    // Check minimum ports
    if (appliesWhen.minPorts && sequence.length < appliesWhen.minPorts) {
        return false;
    }

    // Check maximum ports
    if (appliesWhen.maxPorts && sequence.length > appliesWhen.maxPorts) {
        return false;
    }

    // Check vessel types
    if (appliesWhen.vesselTypes && appliesWhen.vesselTypes.length > 0) {
        if (!appliesWhen.vesselTypes.includes(vesselType?.toUpperCase())) {
            return false;
        }
    }

    // Check lanes
    if (appliesWhen.lanes && appliesWhen.lanes.length > 0) {
        if (!appliesWhen.lanes.includes(lane?.toUpperCase())) {
            return false;
        }
    }

    return true;
};

module.exports = mongoose.model('SequenceRule', sequenceRuleSchema);
