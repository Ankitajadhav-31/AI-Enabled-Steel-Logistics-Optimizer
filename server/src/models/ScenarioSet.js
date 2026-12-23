/**
 * ScenarioSet Model
 * Represents a collection of scenarios for sensitivity analysis
 */

const mongoose = require('mongoose');

const ParamSweepSchema = new mongoose.Schema({
    paramName: { type: String, required: true },
    type: { type: String, enum: ['range', 'list'], required: true },
    min: Number,
    max: Number,
    step: Number,
    values: [mongoose.Schema.Types.Mixed]
}, { _id: false });

const ScenarioSetSchema = new mongoose.Schema({
    setId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    description: String,
    basePlanId: String,
    basePlanSnapshot: { type: mongoose.Schema.Types.Mixed },
    baseCostBreakdown: { type: mongoose.Schema.Types.Mixed },
    paramSweeps: [ParamSweepSchema],
    maxScenarios: { type: Number, default: 200 },
    scenarios: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Scenario' }],
    status: {
        type: String,
        enum: ['PENDING', 'RUNNING', 'COMPLETE', 'FAILED'],
        default: 'PENDING'
    },
    progress: {
        total: { type: Number, default: 0 },
        completed: { type: Number, default: 0 },
        failed: { type: Number, default: 0 }
    },
    resultSummary: {
        bestScenario: String,
        worstScenario: String,
        avgCostDelta: Number,
        topDrivers: [mongoose.Schema.Types.Mixed]
    },
    createdBy: String,
    createdAt: { type: Date, default: Date.now },
    completedAt: Date,
    notes: String
});

// Index for efficient queries
ScenarioSetSchema.index({ createdAt: -1 });
ScenarioSetSchema.index({ status: 1 });

module.exports = mongoose.model('ScenarioSet', ScenarioSetSchema);
