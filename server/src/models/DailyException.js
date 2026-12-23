/**
 * DailyException Model
 * Tracks exceptions/deviations in daily schedules
 */

const mongoose = require('mongoose');

const dailyExceptionSchema = new mongoose.Schema({
    exceptionId: { type: String, required: true, unique: true, index: true },
    scheduleId: { type: String, required: true, index: true },
    date: { type: Date, required: true, index: true },
    assignmentId: { type: String, required: true, index: true },

    type: {
        type: String,
        enum: ['DELAY', 'DIVERT', 'CANCEL', 'REROUTE', 'RAKE_SHORTAGE', 'BERTH_CONFLICT', 'WEATHER', 'EQUIPMENT', 'OTHER'],
        required: true
    },
    severity: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
        default: 'MEDIUM'
    },

    reportedBy: { type: String, required: true },
    reportedAt: { type: Date, default: Date.now },

    payload: {
        // For DELAY
        newEta: Date,
        delayHours: Number,
        reason: String,
        impactEstimateHours: Number,

        // For DIVERT
        originalPort: String,
        newPort: String,
        divertReason: String,

        // For RAKE_SHORTAGE
        requiredRakes: Number,
        availableRakes: Number,
        shortfall: Number,

        // For BERTH_CONFLICT
        conflictingVesselId: String,
        conflictingAssignmentId: String,

        // General
        suggestedAction: String,
        additionalInfo: mongoose.Schema.Types.Mixed
    },

    // Impact assessment
    impact: {
        costDelta: Number,
        tonsDelta: Number,
        affectedPlants: [String],
        affectedAssignments: [String],
        kpiImpact: {
            onTimeDelivery: Number,
            demurrageRisk: Number
        }
    },

    // Resolution
    status: {
        type: String,
        enum: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'ESCALATED', 'AUTO_RESOLVED'],
        default: 'OPEN'
    },
    resolvedAt: Date,
    resolvedBy: String,
    resolutionNotes: String,
    resolutionAction: {
        type: String,
        enum: ['WAIT', 'DIVERT', 'TRANSHIP', 'RESHUFFLE', 'CANCEL', 'ACCEPT', 'OTHER']
    },

    // Escalation
    escalatedAt: Date,
    escalatedTo: String,
    escalationReason: String,

    // Traceability
    monthlyLineId: String,
    monthlyPlanId: String,
    triggeredReallocation: Boolean,
    reallocationVersionId: String
}, {
    timestamps: true
});

// Indexes
dailyExceptionSchema.index({ scheduleId: 1, date: 1 });
dailyExceptionSchema.index({ type: 1, status: 1 });
dailyExceptionSchema.index({ monthlyPlanId: 1 });
dailyExceptionSchema.index({ reportedAt: -1 });

module.exports = mongoose.model('DailyException', dailyExceptionSchema);
