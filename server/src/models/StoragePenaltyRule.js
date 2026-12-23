const mongoose = require('mongoose');

const storagePenaltyRuleSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        comment: 'Rule name/description'
    },
    portCode: {
        type: String,
        uppercase: true,
        trim: true,
        index: true,
        comment: 'Port code (null for global rules)'
    },
    thresholdTons: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Stock threshold that triggers penalty'
    },
    penaltyType: {
        type: String,
        enum: ['PER_TON_DAY', 'PERCENTAGE', 'FLAT'],
        required: true,
        comment: 'Type of penalty calculation'
    },
    value: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Penalty value (INR/ton/day, percentage, or flat INR)'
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
    notes: {
        type: String,
        trim: true
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    }
}, {
    timestamps: true
});

// Compound index for efficient queries
storagePenaltyRuleSchema.index({ portCode: 1, effectiveFrom: -1, isActive: 1 });

// Static method to get active rules for a port
storagePenaltyRuleSchema.statics.getActiveRules = async function (portCode, asOfDate = new Date()) {
    return this.find({
        $or: [
            { portCode: portCode.toUpperCase() },
            { portCode: null } // Global rules
        ],
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ portCode: -1, effectiveFrom: -1 }); // Port-specific rules first
};

// Method to calculate penalty
storagePenaltyRuleSchema.methods.calculatePenalty = function (overflowTons, days, baseStorageCost = 0) {
    if (overflowTons <= 0) return 0;

    switch (this.penaltyType) {
        case 'PER_TON_DAY':
            return overflowTons * this.value * days;

        case 'PERCENTAGE':
            return baseStorageCost * (this.value / 100);

        case 'FLAT':
            return this.value * days;

        default:
            return 0;
    }
};

module.exports = mongoose.model('StoragePenaltyRule', storagePenaltyRuleSchema);
