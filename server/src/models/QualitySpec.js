const mongoose = require('mongoose');

const qualitySpecSchema = new mongoose.Schema({
    specId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        index: true
    },
    plantId: {
        type: String,
        required: true,
        ref: 'Plant',
        index: true
    },
    productType: {
        type: String,
        required: true,
        enum: ['COAL', 'LIMESTONE'],
        index: true
    },
    propertyConstraints: {
        type: Map,
        of: mongoose.Schema.Types.Mixed,
        required: true,
        comment: 'Property constraints as key-value pairs, e.g., ash_pct: {max: 12}, cv_kcal_kg: {min: 6500}'
    },
    blendAllowed: {
        type: Boolean,
        default: true,
        comment: 'Whether blending is allowed to meet specifications'
    },
    blendRulesRef: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'BlendRecipe',
        default: null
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
qualitySpecSchema.index({ plantId: 1, productType: 1, isActive: 1 });
qualitySpecSchema.index({ isActive: 1, effectiveFrom: -1 });

// Static method to get active spec for plant
qualitySpecSchema.statics.getActiveSpec = async function (plantId, productType, asOfDate = new Date()) {
    return this.findOne({
        plantId,
        productType,
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ effectiveFrom: -1 });
};

// Method to check if property meets constraint
qualitySpecSchema.methods.checkProperty = function (property, value) {
    const constraint = this.propertyConstraints.get(property);

    if (!constraint) {
        return { meets: true, message: 'No constraint defined' };
    }

    if (constraint.min !== undefined && value < constraint.min) {
        return {
            meets: false,
            message: `${property} ${value} is below minimum ${constraint.min}`,
            required: constraint.min,
            actual: value,
            type: 'min'
        };
    }

    if (constraint.max !== undefined && value > constraint.max) {
        return {
            meets: false,
            message: `${property} ${value} exceeds maximum ${constraint.max}`,
            required: constraint.max,
            actual: value,
            type: 'max'
        };
    }

    return { meets: true, message: 'Constraint satisfied' };
};

// Method to validate all properties
qualitySpecSchema.methods.validateProperties = function (properties) {
    const violations = [];

    for (const [property, constraint] of this.propertyConstraints.entries()) {
        const value = properties[property];

        if (value === undefined || value === null) {
            violations.push({
                property,
                message: `Property ${property} is missing`,
                required: constraint,
                actual: null
            });
            continue;
        }

        const check = this.checkProperty(property, value);
        if (!check.meets) {
            violations.push({
                property,
                message: check.message,
                required: check.required,
                actual: check.actual,
                type: check.type
            });
        }
    }

    return {
        valid: violations.length === 0,
        violations
    };
};

module.exports = mongoose.model('QualitySpec', qualitySpecSchema);
