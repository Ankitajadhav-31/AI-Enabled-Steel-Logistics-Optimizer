const mongoose = require('mongoose');

const qualityToleranceRuleSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    productType: {
        type: String,
        required: true,
        enum: ['COAL', 'LIMESTONE'],
        index: true
    },
    property: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    tolerancePlus: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Allowed positive deviation from constraint'
    },
    toleranceMinus: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Allowed negative deviation from constraint'
    },
    enforcement: {
        type: String,
        required: true,
        enum: ['HARD', 'SOFT'],
        index: true
    },
    penaltyInr: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Penalty per ton for SOFT violations'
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

// Indexes
qualityToleranceRuleSchema.index({ productType: 1, property: 1, isActive: 1 });
qualityToleranceRuleSchema.index({ enforcement: 1, isActive: 1 });

// Static method to get active tolerance for property
qualityToleranceRuleSchema.statics.getToleranceForProperty = async function (productType, property, asOfDate = new Date()) {
    return this.findOne({
        productType,
        property,
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ effectiveFrom: -1 });
};

// Method to check if value is within tolerance
qualityToleranceRuleSchema.methods.isWithinTolerance = function (actualValue, requiredValue, constraintType) {
    if (constraintType === 'max') {
        // For max constraints, check if actual exceeds required + tolerance
        return actualValue <= (requiredValue + this.tolerancePlus);
    } else if (constraintType === 'min') {
        // For min constraints, check if actual is below required - tolerance
        return actualValue >= (requiredValue - this.toleranceMinus);
    }

    return false;
};

// Method to calculate penalty
qualityToleranceRuleSchema.methods.calculatePenalty = function (tons, deviation) {
    if (this.enforcement === 'HARD') {
        return 0;
    }

    // Penalty is per ton, scaled by deviation magnitude
    return this.penaltyInr * tons * Math.abs(deviation);
};

module.exports = mongoose.model('QualityToleranceRule', qualityToleranceRuleSchema);
