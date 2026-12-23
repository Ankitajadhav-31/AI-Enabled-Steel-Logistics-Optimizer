const mongoose = require('mongoose');

const railConstraintConfigSchema = new mongoose.Schema({
    configId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        index: true
    },
    costPerRakeShortageInr: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Cost penalty per rake shortage (emergency trucking/alternate transport)'
    },
    penaltyPerHourDelayInr: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Penalty per hour of delay in rake availability'
    },
    congestionWindowHours: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Time window to check for congestion'
    },
    softAllowShortage: {
        type: Boolean,
        default: true,
        comment: 'If true, allow rake shortages with penalty; if false, hard constraint'
    },
    maxShortagePercentage: {
        type: Number,
        min: 0,
        max: 100,
        default: 20,
        comment: 'Maximum allowed shortage as percentage of total requirement'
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

// Index
railConstraintConfigSchema.index({ isActive: 1, effectiveFrom: -1 });

// Static method to get active config
railConstraintConfigSchema.statics.getActiveConfig = async function (asOfDate = new Date()) {
    const config = await this.findOne({
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ effectiveFrom: -1 });

    if (!config) {
        // Return default config
        return {
            costPerRakeShortageInr: 120000,
            penaltyPerHourDelayInr: 3500,
            congestionWindowHours: 24,
            softAllowShortage: true,
            maxShortagePercentage: 20
        };
    }

    return config;
};

// Method to calculate shortage cost
railConstraintConfigSchema.methods.calculateShortageCost = function (shortageCount, delayHours = 0) {
    const shortageCost = shortageCount * this.costPerRakeShortageInr;
    const delayCost = delayHours * this.penaltyPerHourDelayInr;

    return {
        shortageCost,
        delayCost,
        totalCost: shortageCost + delayCost
    };
};

module.exports = mongoose.model('RailConstraintConfig', railConstraintConfigSchema);
