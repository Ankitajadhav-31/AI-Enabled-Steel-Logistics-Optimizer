/**
 * PlannedActualRecord Model
 * 
 * Tracks planned vs actual performance for reconciliation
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

const etaSchema = new mongoose.Schema({
    vesselId: { type: String, required: true },
    plannedEta: Date,
    ata: Date,
    varianceHours: Number
}, { _id: false });

const rakeSchema = new mongoose.Schema({
    portCode: { type: String, required: true },
    plannedRakes: Number,
    actualRakes: Number,
    varianceRakes: Number
}, { _id: false });

const demurrageEventSchema = new mongoose.Schema({
    vesselId: { type: String, required: true },
    portCode: { type: String, required: true },
    hoursWaited: { type: Number, required: true },
    chargedInr: { type: Number, required: true },
    reason: String,
    disputed: { type: Boolean, default: false },
    disputeId: String
}, { _id: false });

const varianceDriverSchema = new mongoose.Schema({
    driver: { type: String, required: true },
    deltaInr: { type: Number, required: true },
    explanation: String,
    category: {
        type: String,
        enum: ['COST', 'TIME', 'VOLUME', 'OPERATIONAL'],
        default: 'COST'
    }
}, { _id: false });

const plannedActualRecordSchema = new mongoose.Schema({
    recordId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    planVersionId: {
        type: String,
        index: true
    },
    costRunId: {
        type: String,
        index: true
    },
    planned: {
        costBreakdown: costBreakdownSchema,
        etas: [etaSchema],
        rakes: [rakeSchema]
    },
    actual: {
        costBreakdown: costBreakdownSchema,
        atas: [etaSchema],
        actualRakes: [rakeSchema],
        demurrageEvents: [demurrageEventSchema]
    },
    variance: {
        totalDeltaInr: { type: Number, required: true },
        pctDelta: { type: Number, required: true },
        drivers: [varianceDriverSchema],
        summary: String,
        riskScore: {
            type: Number,
            min: 0,
            max: 1,
            default: 0
        }
    },
    reconciledAt: {
        type: Date,
        required: true,
        index: true
    },
    reconciledBy: {
        type: String,
        required: true
    },
    reconcileVersion: {
        type: String,
        default: '1.0'
    },
    dataQuality: {
        completeness: { type: Number, min: 0, max: 1 },
        accuracy: { type: Number, min: 0, max: 1 },
        timeliness: { type: Number, min: 0, max: 1 },
        issues: [String]
    },
    status: {
        type: String,
        enum: ['DRAFT', 'RECONCILED', 'DISPUTED', 'APPROVED'],
        default: 'RECONCILED'
    },
    notes: String
}, {
    timestamps: true
});

// Indexes
plannedActualRecordSchema.index({ planVersionId: 1, reconciledAt: -1 });
plannedActualRecordSchema.index({ costRunId: 1, reconciledAt: -1 });
plannedActualRecordSchema.index({ 'planned.etas.vesselId': 1 });
plannedActualRecordSchema.index({ 'actual.demurrageEvents.vesselId': 1 });
plannedActualRecordSchema.index({ status: 1, reconciledAt: -1 });

// Pre-save middleware to compute variance summary
plannedActualRecordSchema.pre('save', function (next) {
    if (this.variance && this.variance.drivers) {
        // Generate auto summary
        const topDrivers = this.variance.drivers
            .sort((a, b) => Math.abs(b.deltaInr) - Math.abs(a.deltaInr))
            .slice(0, 3);

        const summaryParts = topDrivers.map(d => {
            const sign = d.deltaInr > 0 ? 'increased' : 'decreased';
            const amount = Math.abs(d.deltaInr);
            return `${d.driver} ${sign} by ₹${amount.toLocaleString()}`;
        });

        this.variance.summary = summaryParts.join('; ');
    }
    next();
});

// Static methods
plannedActualRecordSchema.statics.findByVessel = function (vesselId) {
    return this.find({
        $or: [
            { 'planned.etas.vesselId': vesselId },
            { 'actual.atas.vesselId': vesselId },
            { 'actual.demurrageEvents.vesselId': vesselId }
        ]
    }).sort({ reconciledAt: -1 });
};

plannedActualRecordSchema.statics.getVarianceStats = function (dateRange = {}) {
    const pipeline = [
        {
            $match: {
                ...(dateRange.start && { reconciledAt: { $gte: new Date(dateRange.start) } }),
                ...(dateRange.end && { reconciledAt: { $lte: new Date(dateRange.end) } })
            }
        },
        {
            $group: {
                _id: null,
                avgVarianceInr: { $avg: '$variance.totalDeltaInr' },
                avgVariancePct: { $avg: '$variance.pctDelta' },
                totalRecords: { $sum: 1 },
                positiveVariances: {
                    $sum: { $cond: [{ $gt: ['$variance.totalDeltaInr', 0] }, 1, 0] }
                }
            }
        }
    ];
    return this.aggregate(pipeline);
};

module.exports = mongoose.model('PlannedActualRecord', plannedActualRecordSchema);
