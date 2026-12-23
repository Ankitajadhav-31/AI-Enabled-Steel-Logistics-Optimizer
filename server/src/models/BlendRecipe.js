const mongoose = require('mongoose');

const blendComponentSchema = new mongoose.Schema({
    gradeCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true
    },
    minPct: {
        type: Number,
        required: true,
        min: 0,
        max: 1
    },
    maxPct: {
        type: Number,
        required: true,
        min: 0,
        max: 1
    }
}, { _id: false });

const blendRecipeSchema = new mongoose.Schema({
    recipeId: {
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
    components: {
        type: [blendComponentSchema],
        required: true,
        validate: {
            validator: function (components) {
                return components && components.length > 0;
            },
            message: 'At least one component is required'
        }
    },
    computedTarget: {
        type: Map,
        of: Number,
        comment: 'Target quality properties for this blend'
    },
    allowed: {
        type: Boolean,
        default: true,
        index: true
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
blendRecipeSchema.index({ plantId: 1, productType: 1, allowed: 1 });
blendRecipeSchema.index({ isActive: 1, effectiveFrom: -1 });

// Validation
blendRecipeSchema.pre('save', function (next) {
    // Validate component percentages
    for (const component of this.components) {
        if (component.minPct > component.maxPct) {
            return next(new Error(`Component ${component.gradeCode}: minPct cannot exceed maxPct`));
        }
    }
    next();
});

// Static method to get active recipes for plant
blendRecipeSchema.statics.getActiveRecipes = async function (plantId, productType, asOfDate = new Date()) {
    return this.find({
        plantId,
        productType,
        allowed: true,
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ effectiveFrom: -1 });
};

// Method to check if component percentages are valid
blendRecipeSchema.methods.validateComponentPercentages = function (actualComponents) {
    const violations = [];

    for (const recipeComp of this.components) {
        const actualComp = actualComponents.find(c => c.gradeCode === recipeComp.gradeCode);

        if (!actualComp) {
            continue; // Component not used, which is OK if minPct is 0
        }

        if (actualComp.pct < recipeComp.minPct) {
            violations.push({
                gradeCode: recipeComp.gradeCode,
                message: `Percentage ${actualComp.pct} is below minimum ${recipeComp.minPct}`,
                required: recipeComp.minPct,
                actual: actualComp.pct
            });
        }

        if (actualComp.pct > recipeComp.maxPct) {
            violations.push({
                gradeCode: recipeComp.gradeCode,
                message: `Percentage ${actualComp.pct} exceeds maximum ${recipeComp.maxPct}`,
                required: recipeComp.maxPct,
                actual: actualComp.pct
            });
        }
    }

    return {
        valid: violations.length === 0,
        violations
    };
};

module.exports = mongoose.model('BlendRecipe', blendRecipeSchema);
