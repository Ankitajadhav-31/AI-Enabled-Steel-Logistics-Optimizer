/**
 * DailySchedule Model
 * Daily dispatch schedule with vessel-day assignments
 */

const mongoose = require('mongoose');

const dayAssignmentSchema = new mongoose.Schema({
    assignmentId: { type: String, required: true },
    vesselId: { type: String, required: true },
    voyageNo: String,
    portCode: { type: String, required: true },
    eta: Date,
    berthWindowStart: Date,
    berthWindowEnd: Date,
    plannedTons: { type: Number, default: 0 },
    plannedRakes: { type: Number, default: 0 },
    assignedRakes: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'DELAYED', 'DIVERTED', 'CANCELLED'],
        default: 'PENDING'
    },
    reason: String,
    // Traceability to monthly
    monthlyLineId: String,
    monthlyPlanId: String,
    // Actuals
    actualTons: Number,
    actualRakes: Number,
    actualBerthStart: Date,
    actualBerthEnd: Date,
    // Cost tracking
    estimatedCost: Number,
    actualCost: Number,
    demurrageHours: Number,
    demurrageCost: Number,
    // Flags
    hasException: { type: Boolean, default: false },
    exceptionIds: [String],
    contingencyApplied: String,
    lockedBy: String,
    lockedAt: Date
}, { _id: false });

const dailyScheduleSchema = new mongoose.Schema({
    scheduleId: { type: String, required: true, unique: true, index: true },
    planId: { type: String, required: true, index: true },
    planVersionId: { type: String, required: true, index: true },
    date: { type: Date, required: true },
    generatedBy: { type: String, enum: ['system', 'user'], default: 'system' },
    status: {
        type: String,
        enum: ['DRAFT', 'PUBLISHED', 'LOCKED', 'EXECUTED', 'RECONCILED'],
        default: 'DRAFT'
    },
    dayAssignments: [dayAssignmentSchema],

    // Daily summary
    summary: {
        totalPlannedTons: Number,
        totalActualTons: Number,
        totalPlannedRakes: Number,
        totalActualRakes: Number,
        assignmentCount: Number,
        completedCount: Number,
        delayedCount: Number,
        exceptionCount: Number
    },

    // Constraints snapshot for the day
    constraintsSnapshot: {
        rakeAvailability: mongoose.Schema.Types.Mixed,
        berthCapacity: mongoose.Schema.Types.Mixed,
        plantDemand: mongoose.Schema.Types.Mixed
    },

    // Generation metadata
    generationMode: { type: String, enum: ['GREEDY', 'SOLVER', 'MANUAL'], default: 'GREEDY' },
    generationLog: [{
        timestamp: Date,
        action: String,
        details: String
    }],
    optimizerRunId: String,

    // Locking
    isLocked: { type: Boolean, default: false },
    lockedBy: String,
    lockedAt: Date,
    lockReason: String
}, {
    timestamps: true
});

// Indexes for fast lookup
dailyScheduleSchema.index({ date: 1, planVersionId: 1 });
dailyScheduleSchema.index({ planId: 1, date: 1 });
dailyScheduleSchema.index({ 'dayAssignments.assignmentId': 1 });
dailyScheduleSchema.index({ 'dayAssignments.vesselId': 1 });
dailyScheduleSchema.index({ date: 1, status: 1 });

module.exports = mongoose.model('DailySchedule', dailyScheduleSchema);
