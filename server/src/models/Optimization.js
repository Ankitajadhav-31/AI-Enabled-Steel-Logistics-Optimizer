const mongoose = require('mongoose');

const optimizationSchema = new mongoose.Schema({
  runId: {
    type: String,
    unique: true,
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed'],
    default: 'pending',
  },
  inputData: {
    vessels: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vessel' }],
    constraints: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Constraint' }],
    objective: String,
  },
  results: {
    totalCost: Number,
    savings: Number,
    assignments: [{
      vessel: { type: mongoose.Schema.Types.ObjectId, ref: 'Vessel' },
      port: { type: mongoose.Schema.Types.ObjectId, ref: 'Port' },
      plant: { type: mongoose.Schema.Types.ObjectId, ref: 'Plant' },
      cost: Number,
      route: String,
    }],
    timeline: mongoose.Schema.Types.Mixed,
    metrics: mongoose.Schema.Types.Mixed,
  },
  startTime: Date,
  endTime: Date,
  executionTime: Number,
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, {
  timestamps: true,
});

optimizationSchema.index({ runId: 1 });
optimizationSchema.index({ createdBy: 1, createdAt: -1 });

module.exports = mongoose.model('Optimization', optimizationSchema);
