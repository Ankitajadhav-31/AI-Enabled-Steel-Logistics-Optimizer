/**
 * BusinessRuleVersion Model
 * Immutable version snapshots for business rules
 */

const mongoose = require('mongoose');

const businessRuleVersionSchema = new mongoose.Schema({
    versionId: { type: String, required: true, unique: true, index: true },
    ruleId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    author: { type: String, required: true },

    // Immutable expression snapshot
    expressionSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },

    // Version metadata
    notes: String,
    changeReason: String,

    // Effective period
    effectiveFrom: Date,
    effectiveTo: Date,

    // Status
    status: {
        type: String,
        enum: ['DRAFT', 'ACTIVE', 'RETIRED', 'ARCHIVED'],
        default: 'DRAFT'
    },

    // Activation metadata
    activatedAt: Date,
    activatedBy: String,
    retiredAt: Date,
    retiredBy: String,

    // Diff from previous version
    diff: {
        fieldsChanged: [String],
        previousVersionId: String
    }
}, {
    timestamps: true
});

// Compound indexes
businessRuleVersionSchema.index({ ruleId: 1, versionNumber: 1 }, { unique: true });
businessRuleVersionSchema.index({ ruleId: 1, status: 1 });
businessRuleVersionSchema.index({ effectiveFrom: 1, effectiveTo: 1 });

module.exports = mongoose.model('BusinessRuleVersion', businessRuleVersionSchema);
