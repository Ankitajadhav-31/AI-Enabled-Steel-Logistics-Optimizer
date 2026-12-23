const mongoose = require('mongoose');

const rakeTurnaroundRuleSchema = new mongoose.Schema({
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    rakeType: {
        type: String,
        required: true,
        enum: ['BOXN', 'BOBRN', 'BCN', 'BCNA', 'BCNHL', 'ALL'],
        index: true
    },
    minTurnaroundHours: {
        type: Number,
        required: true,
        min: 0
    },
    maxTurnaroundHours: {
        type: Number,
        required: true,
        min: 0
    },
    defaultTurnaroundHours: {
        type: Number,
        required: true,
        min: 0
    },
    effectiveFrom: {
        type: Date,
        required: true,
        index: true
    },
    effectiveTo: {
        type: Date
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    },
    notes: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

// Compound indexes
rakeTurnaroundRuleSchema.index({ portCode: 1, rakeType: 1, effectiveFrom: -1 });
rakeTurnaroundRuleSchema.index({ isActive: 1, effectiveFrom: -1 });

// Static method to get turnaround time
rakeTurnaroundRuleSchema.statics.getTurnaroundHours = async function (portCode, rakeType, asOfDate = new Date()) {
    // Try to find specific rule for port and rake type
    let rule = await this.findOne({
        portCode: portCode.toUpperCase(),
        rakeType,
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ effectiveFrom: -1 });

    // If not found, try to find rule for 'ALL' rake types
    if (!rule) {
        rule = await this.findOne({
            portCode: portCode.toUpperCase(),
            rakeType: 'ALL',
            isActive: true,
            effectiveFrom: { $lte: asOfDate },
            $or: [
                { effectiveTo: null },
                { effectiveTo: { $gte: asOfDate } }
            ]
        }).sort({ effectiveFrom: -1 });
    }

    if (rule) {
        return {
            min: rule.minTurnaroundHours,
            max: rule.maxTurnaroundHours,
            default: rule.defaultTurnaroundHours
        };
    }

    // Default fallback
    return {
        min: 12,
        max: 48,
        default: 24
    };
};

// Validation
rakeTurnaroundRuleSchema.pre('save', function (next) {
    if (this.minTurnaroundHours > this.defaultTurnaroundHours) {
        next(new Error('minTurnaroundHours cannot be greater than defaultTurnaroundHours'));
    }
    if (this.defaultTurnaroundHours > this.maxTurnaroundHours) {
        next(new Error('defaultTurnaroundHours cannot be greater than maxTurnaroundHours'));
    }
    next();
});

module.exports = mongoose.model('RakeTurnaroundRule', rakeTurnaroundRuleSchema);
