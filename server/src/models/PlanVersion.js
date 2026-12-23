/**
 * PlanVersion Model - Immutable snapshot
 */

const mongoose = require('mongoose');

const planVersionSchema = new mongoose.Schema({
    versionId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    planId: {
        type: String,
        required: true,
        index: true
    },
    versionNumber: {
        type: Number,
        required: true
    },
    author: {
        type: String,
        required: true,
        index: true
    },
    createdAt: {
        type: Date,
        default: Date.now,
        index: true
    },
    planSnapshot: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    costBreakdown: {
        totalCostInr: Number,
        components: {
            oceanFreightInr: { type: Number, default: 0 },
            portHandlingInr: { type: Number, default: 0 },
            railwayFreightInr: { type: Number, default: 0 },
            demurrageInr: { type: Number, default: 0 },
            storageInr: { type: Number, default: 0 },
            transhipInr: { type: Number, default: 0 },
            extraSteamingInr: { type: Number, default: 0 },
            otherInr: { type: Number, default: 0 }
        }
    },
    runRefs: [String],
    notes: String,
    statusLabel: {
        type: String,
        enum: ['DRAFT', 'SIMULATED', 'SUBMITTED', 'APPROVED', 'ACTIVE', 'COMPLETED', 'ARCHIVED'],
        default: 'DRAFT',
        index: true
    },
    meta: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    archived: {
        type: Boolean,
        default: false,
        index: true
    },
    archivedAt: Date,
    archivedLocation: String
}, {
    timestamps: false
});

// Compound indexes
planVersionSchema.index({ planId: 1, versionNumber: -1 });
planVersionSchema.index({ planId: 1, createdAt: -1 });
planVersionSchema.index({ author: 1, createdAt: -1 });
planVersionSchema.index({ statusLabel: 1, createdAt: -1 });

// Static methods
planVersionSchema.statics.findByPlan = function (planId) {
    return this.find({ planId }).sort({ versionNumber: -1 });
};

planVersionSchema.statics.getLatestVersion = function (planId) {
    return this.findOne({ planId }).sort({ versionNumber: -1 });
};

planVersionSchema.statics.findByStatus = function (statusLabel) {
    return this.find({ statusLabel, archived: false }).sort({ createdAt: -1 });
};

module.exports = mongoose.model('PlanVersion', planVersionSchema);
