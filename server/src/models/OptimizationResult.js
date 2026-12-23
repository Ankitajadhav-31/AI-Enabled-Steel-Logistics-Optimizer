const mongoose = require('mongoose');

const optimizationResultSchema = new mongoose.Schema({
  runId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  runDate: {
    type: Date,
    default: Date.now,
    index: true
  },
  status: {
    type: String,
    enum: ['running', 'completed', 'failed'],
    default: 'running',
    index: true
  },
  inputData: {
    vessels: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vessel'
    }],
    ports: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Port'
    }],
    plants: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Plant'
    }],
    constraints: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Constraint'
    }
  },
  results: {
    totalCost: {
      type: Number,
      default: 0
    },
    breakdown: {
      oceanFreight: { type: Number, default: 0 },
      portCharges: { type: Number, default: 0 },
      railFreight: { type: Number, default: 0 },
      demurrage: { type: Number, default: 0 }
    },
    vesselAllocations: [{
      vessel: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vessel'
      },
      portAssignments: [{
        port: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Port'
        },
        quantity: Number,
        sequence: Number,
        estimatedArrival: Date,
        estimatedDischarge: Number // hours
      }],
      plantAllocations: [{
        plant: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Plant'
        },
        quantity: Number,
        railRakes: Number,
        cost: Number
      }]
    }],
    railSchedule: [{
      port: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Port'
      },
      plant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plant'
      },
      rakes: Number,
      departureDate: Date,
      arrivalDate: Date
    }],
    costSavings: {
      type: Number,
      default: 0
    },
    demurrageAvoided: {
      type: Number,
      default: 0
    }
  },
  performance: {
    executionTime: Number, // seconds
    iterations: Number,
    convergence: Number
  },
  comparisonWithPrevious: {
    costDifference: Number,
    percentageImprovement: Number
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Index for querying recent optimizations
optimizationResultSchema.index({ status: 1, runDate: -1 });

module.exports = mongoose.model('OptimizationResult', optimizationResultSchema);
