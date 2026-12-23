/**
 * MonthlyToDailyLink Model
 * Index mapping monthly allocation lines to daily assignments for traceability
 */

const mongoose = require('mongoose');

const monthlyToDailyLinkSchema = new mongoose.Schema({
    linkId: { type: String, required: true, unique: true, index: true },

    // Monthly reference
    monthlyPlanId: { type: String, required: true, index: true },
    monthlyVersionId: { type: String, required: true, index: true },
    monthlyLineId: { type: String, required: true, index: true },

    // Daily reference
    scheduleId: { type: String, required: true },
    assignmentId: { type: String, required: true, index: true },
    date: { type: Date, required: true },

    // Allocation tracking
    allocatedTons: { type: Number, default: 0 },
    plannedTons: { type: Number, default: 0 },
    actualTons: { type: Number, default: 0 },
    variance: { type: Number, default: 0 },
    variancePercent: { type: Number, default: 0 },

    // Status
    status: {
        type: String,
        enum: ['PLANNED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'EXCEPTION', 'CANCELLED'],
        default: 'PLANNED'
    },

    // Exception tracking
    hasException: { type: Boolean, default: false },
    exceptionIds: [String],

    // Cost tracking
    estimatedCost: Number,
    actualCost: Number,
    costVariance: Number
}, {
    timestamps: true
});

// Compound indexes for efficient queries
monthlyToDailyLinkSchema.index({ monthlyPlanId: 1, monthlyLineId: 1 });
monthlyToDailyLinkSchema.index({ monthlyVersionId: 1, date: 1 });
monthlyToDailyLinkSchema.index({ scheduleId: 1, assignmentId: 1 });

// Static method to get cumulative actuals for a monthly line
monthlyToDailyLinkSchema.statics.getCumulativeForLine = async function (monthlyPlanId, monthlyLineId) {
    const result = await this.aggregate([
        { $match: { monthlyPlanId, monthlyLineId } },
        {
            $group: {
                _id: '$monthlyLineId',
                totalPlanned: { $sum: '$plannedTons' },
                totalActual: { $sum: '$actualTons' },
                totalAllocated: { $sum: '$allocatedTons' },
                assignmentCount: { $sum: 1 },
                completedCount: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
                exceptionCount: { $sum: { $cond: ['$hasException', 1, 0] } }
            }
        }
    ]);
    return result[0] || { totalPlanned: 0, totalActual: 0, totalAllocated: 0 };
};

module.exports = mongoose.model('MonthlyToDailyLink', monthlyToDailyLinkSchema);
