const mongoose = require('mongoose');

const whatIfScenarioSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: String,
  baseOptimization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'OptimizationResult'
  },
  modifications: {
    portCapacity: [{
      port: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Port'
      },
      newCapacity: Number
    }],
    railRakes: {
      availablePerDay: Number
    },
    costs: {
      oceanFreight: Number,
      portCharges: Number,
      railFreight: Number
    },
    plantDemand: [{
      plant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plant'
      },
      newDemand: Number
    }]
  },
  results: {
    totalCost: Number,
    costDifference: Number,
    percentageChange: Number,
    allocations: mongoose.Schema.Types.Mixed,
    feasibility: Boolean,
    warnings: [String]
  },
  comparisonMetrics: {
    costComparison: mongoose.Schema.Types.Mixed,
    timeComparison: mongoose.Schema.Types.Mixed,
    resourceUtilization: mongoose.Schema.Types.Mixed
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  isSaved: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('WhatIfScenario', whatIfScenarioSchema);
