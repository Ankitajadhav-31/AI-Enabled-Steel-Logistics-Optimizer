/**
 * ScheduleVersion Model
 * Immutable snapshot of a daily schedule for audit
 */

const mongoose = require('mongoose');

const scheduleVersionSchema = new mongoose.Schema({
    versionId: { type: String, required: true, unique: true, index: true },
    scheduleId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },

    // Immutable snapshot
    snapshot: {
        date: Date,
        planId: String,
        planVersionId: String,
        status: String,
        dayAssignments: mongoose.Schema.Types.Mixed,
        summary: mongoose.Schema.Types.Mixed,
        constraintsSnapshot: mongoose.Schema.Types.Mixed
    },

    // Change metadata
    changedBy: { type: String, required: true },
    changeReason: String,
    changeType: {
        type: String,
        enum: ['INITIAL', 'MANUAL_EDIT', 'EXCEPTION_APPLIED', 'CONTINGENCY_APPLIED', 'SYSTEM_REGEN', 'APPROVAL'],
        default: 'INITIAL'
    },

    // Diff from previous version
    diff: {
        assignmentsAdded: [String],
        assignmentsRemoved: [String],
        assignmentsModified: [{
            assignmentId: String,
            field: String,
            oldValue: mongoose.Schema.Types.Mixed,
            newValue: mongoose.Schema.Types.Mixed
        }]
    },

    // Retention
    retainUntil: Date,
    archived: { type: Boolean, default: false }
}, {
    timestamps: true
});

// Indexes
scheduleVersionSchema.index({ scheduleId: 1, versionNumber: 1 });
scheduleVersionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ScheduleVersion', scheduleVersionSchema);
