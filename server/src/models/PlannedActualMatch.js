/**
 * PlannedActualMatch Model
 * Matches planned vessel calls with actual execution
 */

const mongoose = require('mongoose');

const plannedActualMatchSchema = new mongoose.Schema({
    matchId: {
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
        required: true,
        index: true
    },
    runId: {
        type: String,
        index: true
    },
    vesselId: {
        type: String,
        required: true,
        index: true
    },
    voyageNo: String,

    // Planned data
    planned: {
        eta: Date,
        plannedStart: Date,
        plannedEnd: Date,
        plannedTons: Number,
        plannedRakes: Number,
        plannedDemurrageInr: Number,
        portCode: String
    },

    // Actual data
    actual: {
        arrivalAt: Date,
        berthAt: Date,
        startDischargeAt: Date,
        endDischargeAt: Date,
        departureAt: Date,
        actualTons: Number,
        actualRakes: Number,
        demurrageInr: Number
    },

    // Computed deltas
    deltas: {
        etaDriftHours: Number,
        dischargeHours: Number,
        tonDelta: Number,
        costDeltaInr: Number,
        dischargeRateVariancePct: Number
    },

    // Root cause analysis
    rootCauses: [{
        type: String,
        enum: ['ETA_DRIFT', 'UNLOADING_RATE', 'RAKE_SHORTAGE', 'DIVERT', 'TRANSHIP', 'WEATHER', 'OTHER']
    }],

    // Status
    status: {
        type: String,
        enum: ['PENDING_RECONCILE', 'RECONCILED', 'DISPUTED', 'ADJUSTED'],
        default: 'PENDING_RECONCILE',
        index: true
    },

    // Reconciliation metadata
    reconciledBy: String,
    reconciledAt: Date,
    disputeId: String,
    notes: String,
    evidenceFiles: [String],

    // Confidence score
    matchConfidence: {
        type: Number,
        min: 0,
        max: 100,
        default: 100
    }
}, {
    timestamps: true
});

// Compound indexes
plannedActualMatchSchema.index({ planId: 1, versionId: 1, status: 1 });
plannedActualMatchSchema.index({ vesselId: 1, status: 1 });
plannedActualMatchSchema.index({ status: 1, createdAt: -1 });

// Static methods
plannedActualMatchSchema.statics.findByPlan = function (planId, versionId = null, status = null) {
    const query = { planId };
    if (versionId) query.versionId = versionId;
    if (status) query.status = status;
    return this.find(query).sort({ createdAt: -1 });
};

plannedActualMatchSchema.statics.findPending = function (planId = null) {
    const query = { status: 'PENDING_RECONCILE' };
    if (planId) query.planId = planId;
    return this.find(query).sort({ createdAt: -1 });
};

plannedActualMatchSchema.statics.getStatsByPlan = function (planId, versionId) {
    return this.aggregate([
        {
            $match: { planId, versionId }
        },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalPlannedTons: { $sum: '$planned.plannedTons' },
                totalActualTons: { $sum: '$actual.actualTons' },
                totalPlannedDemurrage: { $sum: '$planned.plannedDemurrageInr' },
                totalActualDemurrage: { $sum: '$actual.demurrageInr' },
                totalCostDelta: { $sum: '$deltas.costDeltaInr' }
            }
        }
    ]);
};

// Instance methods
plannedActualMatchSchema.methods.computeDeltas = function () {
    // ETA drift
    if (this.planned.eta && this.actual.arrivalAt) {
        const driftMs = new Date(this.actual.arrivalAt) - new Date(this.planned.eta);
        this.deltas.etaDriftHours = driftMs / (1000 * 60 * 60);
    }

    // Discharge duration
    if (this.actual.startDischargeAt && this.actual.endDischargeAt) {
        const durationMs = new Date(this.actual.endDischargeAt) - new Date(this.actual.startDischargeAt);
        this.deltas.dischargeHours = durationMs / (1000 * 60 * 60);
    }

    // Ton delta
    if (this.planned.plannedTons && this.actual.actualTons) {
        this.deltas.tonDelta = this.actual.actualTons - this.planned.plannedTons;
    }

    // Cost delta
    if (this.planned.plannedDemurrageInr && this.actual.demurrageInr) {
        this.deltas.costDeltaInr = this.actual.demurrageInr - this.planned.plannedDemurrageInr;
    }

    // Discharge rate variance
    if (this.deltas.dischargeHours && this.actual.actualTons && this.planned.plannedTons) {
        const plannedDuration = (new Date(this.planned.plannedEnd) - new Date(this.planned.plannedStart)) / (1000 * 60 * 60);
        const plannedRate = this.planned.plannedTons / plannedDuration;
        const actualRate = this.actual.actualTons / this.deltas.dischargeHours;
        this.deltas.dischargeRateVariancePct = ((plannedRate - actualRate) / plannedRate) * 100;
    }
};

plannedActualMatchSchema.methods.assignRootCauses = function (thresholds = {}) {
    const causes = [];

    // ETA drift
    if (Math.abs(this.deltas.etaDriftHours) > (thresholds.etaDriftHours || 8)) {
        causes.push('ETA_DRIFT');
    }

    // Unloading rate
    if (this.deltas.dischargeRateVariancePct > (thresholds.dischargeRateVariance || 20)) {
        causes.push('UNLOADING_RATE');
    }

    // Rake shortage
    if (this.actual.actualRakes < this.planned.plannedRakes) {
        causes.push('RAKE_SHORTAGE');
    }

    // Port diversion
    if (this.planned.portCode && this.actual.portCode && this.planned.portCode !== this.actual.portCode) {
        causes.push('DIVERT');
    }

    this.rootCauses = causes.length > 0 ? causes : ['OTHER'];
};

module.exports = mongoose.model('PlannedActualMatch', plannedActualMatchSchema);
