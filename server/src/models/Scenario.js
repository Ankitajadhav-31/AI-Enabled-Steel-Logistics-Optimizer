/**
 * Scenario Model
 * Represents a single scenario within a sensitivity analysis set
 */

const mongoose = require('mongoose');

const ScenarioSchema = new mongoose.Schema({
  scenarioId: { type: String, required: true, unique: true, index: true },
  setId: { type: String, required: true, index: true },
  name: { type: String, required: true },
  params: {
    ETA_shift_hours: Number,
    rake_delta: Number,
    demurrageMultiplier: { type: Number, default: 1.0 },
    bunkerUsdShift: { type: Number, default: 0 },
    portHandlingMultiplier: { type: Number, default: 1.0 },
    storageDaysDelta: { type: Number, default: 0 }
  },
  status: {
    type: String,
    enum: ['PENDING', 'RUNNING', 'COMPLETE', 'FAILED'],
    default: 'PENDING'
  },
  planSnapshot: { type: mongoose.Schema.Types.Mixed },
  costBreakdown: {
    totalCostInr: Number,
    components: {
      oceanFreightInr: Number,
      portHandlingInr: Number,
      railwayFreightInr: Number,
      demurrageInr: Number,
      storageInr: Number,
      otherInr: Number
    },
    perVessel: [mongoose.Schema.Types.Mixed]
  },
  waterfall: [{
    step: String,
    base: Number,
    scenario: Number,
    delta: Number,
    explanation: String
  }],
  deltaVsBase: Number,
  optimizerResultRef: String,
  runTimeMs: Number,
  isPinned: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: Date,
  errorMessage: String
});

// Indexes
ScenarioSchema.index({ setId: 1, status: 1 });
ScenarioSchema.index({ deltaVsBase: 1 });

module.exports = mongoose.model('Scenario', ScenarioSchema);
