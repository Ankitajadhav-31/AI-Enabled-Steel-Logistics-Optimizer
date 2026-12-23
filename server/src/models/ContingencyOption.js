/**
 * ContingencyOption Model
 * 
 * Represents a single contingency option (WAIT, DIVERT, TRANSHIP, REROUTE)
 */

const mongoose = require('mongoose');

const costBreakdownSchema = new mongoose.Schema({
    totalCostInr: Number,
    components: {
        oceanFreightInr: Number,
        portHandlingInr: Number,
        railwayFreightInr: Number,
        demurrageInr: Number,
        storageInr: Number,
        transhipInr: Number,
        extraSteamingInr: Number,
        otherInr: Number
    },
    perVessel: [mongoose.Schema.Types.Mixed]
}, { _id: false });

const estimateSchema = new mongoose.Schema({
    costBreakdown: costBreakdownSchema,
    costDeltaInr: Number,
    costDeltaPercent: Number,
    etaChange: {
        originalEta: Date,
        newEta: Date,
        deltaHours: Number
    },
    riskScore: { type: Number, min: 0, max: 1 },
    riskFactors: [String],
    demurrageAvoided: Number,
    demurrageAdded: Number,
    confidence: { type: Number, min: 0, max: 1 }
}, { _id: false });

const actionItemSchema = new mongoose.Schema({
    action: String,
    responsible: String,
    deadline: Date,
    status: { type: String, enum: ['PENDING', 'IN_PROGRESS', 'COMPLETE'], default: 'PENDING' },
    notes: String
}, { _id: false });

const contingencyOptionSchema = new mongoose.Schema({
    optionId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    setId: {
        type: String,
        required: true,
        index: true
    },
    type: {
        type: String,
        enum: ['WAIT', 'DIVERT', 'TRANSHIP', 'REROUTE'],
        required: true
    },
    name: String,
    description: String,
    params: {
        // WAIT params
        waitHours: Number,

        // DIVERT params
        divertToPort: String,
        extraSteamingNm: Number,

        // TRANSHIP params
        transhipHub: String,
        lighteringTons: Number,
        onwardMode: String, // 'RAIL' or 'COASTAL'

        // REROUTE params
        newPortSequence: [String],
        rakeReschedule: mongoose.Schema.Types.Mixed,

        // Common
        vesselId: String,
        originalPort: String,
        targetPlant: String
    },

    // Fast estimate (heuristic)
    fastEstimate: estimateSchema,

    // Full optimizer result
    fullEstimate: estimateSchema,
    optimizerResultRef: String,
    planSnapshot: mongoose.Schema.Types.Mixed,

    // Waterfall comparison
    waterfall: [{
        step: String,
        base: Number,
        scenario: Number,
        delta: Number,
        explanation: String
    }],

    // Implementation
    implementationActions: [actionItemSchema],
    approvalsRequired: [{
        role: String,
        reason: String,
        approved: Boolean,
        approvedBy: String,
        approvedAt: Date
    }],

    // Scoring
    score: Number,
    rank: Number,
    policyPenalty: Number,
    policyViolations: [String],

    status: {
        type: String,
        enum: ['PENDING', 'FAST_COMPLETE', 'RUNNING_FULL', 'COMPLETE', 'FAILED', 'APPLIED', 'REJECTED'],
        default: 'PENDING'
    },

    // Application tracking
    appliedBy: String,
    appliedAt: Date,
    rejectedBy: String,
    rejectedAt: Date,
    rejectionReason: String,

    runTimeMs: Number,
    errorMessage: String,
    notes: String
}, {
    timestamps: true
});

// Indexes
contingencyOptionSchema.index({ setId: 1, rank: 1 });
contingencyOptionSchema.index({ type: 1 });
contingencyOptionSchema.index({ status: 1 });

module.exports = mongoose.model('ContingencyOption', contingencyOptionSchema);
