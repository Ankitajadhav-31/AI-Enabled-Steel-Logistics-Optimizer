/**
 * CostRun Model
 * 
 * Tracks every optimization run with full cost breakdown and metadata
 */

const mongoose = require('mongoose');

const costBreakdownSchema = new mongoose.Schema({
    totalCostInr: { type: Number, required: true },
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
}, { _id: false });

const vesselBreakdownSchema = new mongoose.Schema({
    vesselId: { type: String, required: true },
    totalInr: { type: Number, required: true },
    components: {
        oceanFreightInr: { type: Number, default: 0 },
        portHandlingInr: { type: Number, default: 0 },
        railwayFreightInr: { type: Number, default: 0 },
        demurrageInr: { type: Number, default: 0 },
        storageInr: { type: Number, default: 0 },
        otherInr: { type: Number, default: 0 }
    }
}, { _id: false });

const runMetricsSchema = new mongoose.Schema({
    cpuMs: { type: Number, default: 0 },
    memMb: { type: Number, default: 0 },
    calls: { type: Number, default: 0 },
    cacheHits: { type: Number, default: 0 },
    cacheMisses: { type: Number, default: 0 }
}, { _id: false });

const provenanceSchema = new mongoose.Schema({
    gitSha: String,
    packageVersion: String,
    buildNumber: String,
    deploymentId: String
}, { _id: false });

const costRunSchema = new mongoose.Schema({
    runId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    runType: {
        type: String,
        enum: ['SENSITIVITY', 'CONTINGENCY', 'MANUAL', 'BATCH', 'BASELINE', 'APPROVAL', 'SINGLE', 'ORIGINAL', 'WAIT', 'DIVERT'],
        required: true,
        index: true
    },
    runTimestamp: {
        type: Date,
        required: true,
        index: true
    },
    optimizerVersion: {
        type: String,
        required: true
    },
    inputSnapshot: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    baseCostBreakdown: costBreakdownSchema,
    resultCostBreakdown: costBreakdownSchema,
    perVesselBreakdown: [vesselBreakdownSchema],
    runDurationMs: {
        type: Number,
        default: 0
    },
    runStatus: {
        type: String,
        enum: ['RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED', 'TIMEOUT'],
        default: 'RUNNING',
        index: true
    },
    runnerUser: {
        type: String,
        required: true,
        index: true
    },
    runnerRole: {
        type: String,
        required: true
    },
    runMetrics: runMetricsSchema,
    tags: [{
        type: String,
        index: true
    }],
    linkedScenarioIds: [String],
    provenance: provenanceSchema,
    archived: {
        type: Boolean,
        default: false,
        index: true
    },
    archivedAt: Date,
    archivedLocation: String,
    errorMessage: String,
    notes: String,
    // Cost deltas computed on save
    costDelta: {
        totalDeltaInr: Number,
        percentDelta: Number,
        componentDeltas: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

// Compound indexes for efficient queries
costRunSchema.index({ runTimestamp: -1, runType: 1 });
costRunSchema.index({ 'inputSnapshot.planId': 1, runTimestamp: -1 });
costRunSchema.index({ 'perVesselBreakdown.vesselId': 1, runTimestamp: -1 });
costRunSchema.index({ runnerUser: 1, runTimestamp: -1 });
costRunSchema.index({ tags: 1, runTimestamp: -1 });
costRunSchema.index({ archived: 1, runTimestamp: -1 });

// Pre-save middleware to compute cost deltas
costRunSchema.pre('save', function (next) {
    if (this.baseCostBreakdown && this.resultCostBreakdown) {
        const baseCost = this.baseCostBreakdown.totalCostInr;
        const resultCost = this.resultCostBreakdown.totalCostInr;

        this.costDelta = {
            totalDeltaInr: resultCost - baseCost,
            percentDelta: baseCost > 0 ? ((resultCost - baseCost) / baseCost) * 100 : 0,
            componentDeltas: {}
        };

        // Compute component deltas
        const baseComponents = this.baseCostBreakdown.components || {};
        const resultComponents = this.resultCostBreakdown.components || {};

        for (const component of Object.keys(resultComponents)) {
            const baseCmp = baseComponents[component] || 0;
            const resultCmp = resultComponents[component] || 0;
            this.costDelta.componentDeltas[component] = resultCmp - baseCmp;
        }
    }
    next();
});

// Static methods
costRunSchema.statics.findByPlanId = function (planId, options = {}) {
    const query = { 'inputSnapshot.planId': planId };
    if (options.excludeArchived) query.archived = false;
    return this.find(query).sort({ runTimestamp: -1 });
};

costRunSchema.statics.findByVessel = function (vesselId, options = {}) {
    const query = { 'perVesselBreakdown.vesselId': vesselId };
    if (options.excludeArchived) query.archived = false;
    return this.find(query).sort({ runTimestamp: -1 });
};

costRunSchema.statics.getRunStats = function (dateRange = {}) {
    const pipeline = [
        {
            $match: {
                archived: false,
                ...(dateRange.start && { runTimestamp: { $gte: new Date(dateRange.start) } }),
                ...(dateRange.end && { runTimestamp: { $lte: new Date(dateRange.end) } })
            }
        },
        {
            $group: {
                _id: '$runType',
                count: { $sum: 1 },
                avgDurationMs: { $avg: '$runDurationMs' },
                successCount: {
                    $sum: { $cond: [{ $eq: ['$runStatus', 'SUCCESS'] }, 1, 0] }
                }
            }
        }
    ];
    return this.aggregate(pipeline);
};

module.exports = mongoose.model('CostRun', costRunSchema);
