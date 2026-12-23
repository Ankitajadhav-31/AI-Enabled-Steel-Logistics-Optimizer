/**
 * ReconciliationReport Model
 * Aggregated reconciliation report for a plan
 */

const mongoose = require('mongoose');

const reconciliationReportSchema = new mongoose.Schema({
    reportId: {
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
    versionId: {
        type: String,
        required: true
    },
    runId: String,

    // Report entries (per-vessel matches)
    entries: [{
        matchId: String,
        vesselId: String,
        metrics: {
            plannedTons: Number,
            actualTons: Number,
            plannedDemurrageInr: Number,
            actualDemurrageInr: Number,
            costDeltaInr: Number,
            etaDriftHours: Number,
            dischargeRateVariancePct: Number
        }
    }],

    // Aggregated KPIs
    kpis: {
        totalPlannedTons: Number,
        totalActualTons: Number,
        totalPlannedDemurrageInr: Number,
        totalActualDemurrageInr: Number,
        costDeltaPercent: Number,
        onTimeDeliveryPct: Number,
        averageDischargeRateVariancePct: Number,
        planAdherencePct: Number,
        totalMatches: Number,
        reconciledMatches: Number,
        disputedMatches: Number
    },

    // Top cost drivers
    topDrivers: [{
        driver: String,
        impactInr: Number,
        count: Number
    }],

    // Report metadata
    generatedBy: String,
    generatedAt: {
        type: Date,
        default: Date.now
    },
    status: {
        type: String,
        enum: ['DRAFT', 'FINAL', 'ARCHIVED'],
        default: 'DRAFT'
    },
    notes: String,
    exportedFormats: [{
        format: String,
        exportedAt: Date,
        exportedBy: String,
        fileUrl: String
    }]
}, {
    timestamps: true
});

// Indexes
reconciliationReportSchema.index({ planId: 1, versionId: 1, createdAt: -1 });
reconciliationReportSchema.index({ status: 1, createdAt: -1 });

// Static methods
reconciliationReportSchema.statics.findByPlan = function (planId, versionId = null) {
    const query = { planId };
    if (versionId) query.versionId = versionId;
    return this.find(query).sort({ createdAt: -1 });
};

reconciliationReportSchema.statics.findRecent = function (limit = 10) {
    return this.find().sort({ createdAt: -1 }).limit(limit);
};

// Instance methods
reconciliationReportSchema.methods.computeKPIs = function (matches) {
    let totalPlannedTons = 0;
    let totalActualTons = 0;
    let totalPlannedDemurrage = 0;
    let totalActualDemurrage = 0;
    let onTimeCount = 0;
    let totalDischargeVariance = 0;
    let adherenceCount = 0;

    matches.forEach(match => {
        totalPlannedTons += match.planned.plannedTons || 0;
        totalActualTons += match.actual.actualTons || 0;
        totalPlannedDemurrage += match.planned.plannedDemurrageInr || 0;
        totalActualDemurrage += match.actual.demurrageInr || 0;

        // On-time delivery (ETA drift < 8 hours)
        if (Math.abs(match.deltas.etaDriftHours) < 8) {
            onTimeCount++;
        }

        // Discharge rate variance
        if (match.deltas.dischargeRateVariancePct) {
            totalDischargeVariance += Math.abs(match.deltas.dischargeRateVariancePct);
        }

        // Plan adherence (ton delta < 5% and ETA drift < 8h)
        const tonVariancePct = Math.abs(match.deltas.tonDelta / match.planned.plannedTons) * 100;
        if (tonVariancePct < 5 && Math.abs(match.deltas.etaDriftHours) < 8) {
            adherenceCount++;
        }
    });

    this.kpis = {
        totalPlannedTons,
        totalActualTons,
        totalPlannedDemurrageInr: totalPlannedDemurrage,
        totalActualDemurrageInr: totalActualDemurrage,
        costDeltaPercent: totalPlannedDemurrage > 0
            ? ((totalActualDemurrage - totalPlannedDemurrage) / totalPlannedDemurrage) * 100
            : 0,
        onTimeDeliveryPct: matches.length > 0 ? (onTimeCount / matches.length) * 100 : 0,
        averageDischargeRateVariancePct: matches.length > 0 ? totalDischargeVariance / matches.length : 0,
        planAdherencePct: matches.length > 0 ? (adherenceCount / matches.length) * 100 : 0,
        totalMatches: matches.length,
        reconciledMatches: matches.filter(m => m.status === 'RECONCILED').length,
        disputedMatches: matches.filter(m => m.status === 'DISPUTED').length
    };
};

reconciliationReportSchema.methods.computeTopDrivers = function (matches) {
    const drivers = {};

    matches.forEach(match => {
        match.rootCauses.forEach(cause => {
            if (!drivers[cause]) {
                drivers[cause] = { driver: cause, impactInr: 0, count: 0 };
            }
            drivers[cause].impactInr += Math.abs(match.deltas.costDeltaInr || 0);
            drivers[cause].count++;
        });
    });

    this.topDrivers = Object.values(drivers)
        .sort((a, b) => b.impactInr - a.impactInr)
        .slice(0, 5);
};

module.exports = mongoose.model('ReconciliationReport', reconciliationReportSchema);
