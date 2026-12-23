/**
 * ContingencySet Model
 * 
 * Represents a set of contingency options generated for a trigger event
 */

const mongoose = require('mongoose');

const triggerEventSchema = new mongoose.Schema({
    triggerId: { type: String, required: true },
    vesselId: { type: String, required: true },
    voyageNo: String,
    currentPort: String,
    plannedNextPort: String,
    eta: Date,
    reason: { type: String, required: true },
    vesselDraftM: Number,
    parcelTons: Number,
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
    reportedAt: Date,
    notes: String
}, { _id: false });

const contingencySetSchema = new mongoose.Schema({
    setId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    name: {
        type: String,
        required: true
    },
    description: String,
    createdBy: {
        type: String,
        default: 'system'
    },
    basePlanSnapshot: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    baseCostBreakdown: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    triggerEvent: {
        type: triggerEventSchema,
        required: true
    },
    paramCandidates: [{
        type: { type: String, enum: ['WAIT', 'DIVERT', 'TRANSHIP', 'REROUTE'] },
        params: mongoose.Schema.Types.Mixed
    }],
    options: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ContingencyOption'
    }],
    status: {
        type: String,
        enum: ['PENDING', 'GENERATING', 'READY', 'RUNNING_FULL', 'COMPLETE', 'FAILED', 'APPLIED'],
        default: 'PENDING'
    },
    progress: {
        total: { type: Number, default: 0 },
        completed: { type: Number, default: 0 },
        failed: { type: Number, default: 0 }
    },
    resultSummary: {
        bestOption: String,
        lowestCostDelta: Number,
        recommendedAction: String
    },
    policy: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    notes: String,
    completedAt: Date
}, {
    timestamps: true
});

// Indexes
contingencySetSchema.index({ 'triggerEvent.vesselId': 1 });
contingencySetSchema.index({ status: 1 });
contingencySetSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ContingencySet', contingencySetSchema);
