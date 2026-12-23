/**
 * MonthlyPlan Model
 * High-level monthly allocation of cargo/tonnage to ports/plants
 */

const mongoose = require('mongoose');

const allocationLineSchema = new mongoose.Schema({
    lineId: { type: String, required: true },
    plantId: { type: String, required: true },
    portPreference: [{ type: String }],
    monthlyTons: { type: Number, required: true },
    priority: { type: Number, default: 1 },
    qualitySpec: {
        ashPctMax: Number,
        moisturePctMax: Number,
        gcvMin: Number,
        sulphurPctMax: Number
    },
    notes: String,
    versionedSnapshots: [{
        versionId: String,
        snapshotAt: Date,
        allocatedTons: Number,
        actualTons: Number,
        variance: Number
    }]
}, { _id: false });

const monthlyPlanSchema = new mongoose.Schema({
    planId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    createdBy: { type: String, required: true },
    status: {
        type: String,
        enum: ['DRAFT', 'SIMULATED', 'SUBMITTED', 'APPROVED', 'ACTIVE', 'COMPLETED', 'ARCHIVED'],
        default: 'DRAFT'
    },
    tags: [String],
    versionPointer: { type: String }, // Current active version
    allocationLines: [allocationLineSchema],
    // KPI summary (updated on changes)
    kpiSummary: {
        totalPlannedTons: Number,
        totalActualTons: Number,
        variancePercent: Number,
        estimatedCost: Number,
        actualCost: Number,
        costVariance: Number,
        onTimeDeliveryPercent: Number,
        demurrageRisk: Number,
        lastUpdated: Date
    },
    // Metadata
    approvedBy: String,
    approvedAt: Date,
    activatedAt: Date,
    completedAt: Date,
    archivedAt: Date
}, {
    timestamps: true
});

// Indexes
monthlyPlanSchema.index({ periodStart: 1, periodEnd: 1 });
monthlyPlanSchema.index({ status: 1 });
monthlyPlanSchema.index({ createdBy: 1 });
monthlyPlanSchema.index({ 'allocationLines.plantId': 1 });

module.exports = mongoose.model('MonthlyPlan', monthlyPlanSchema);
