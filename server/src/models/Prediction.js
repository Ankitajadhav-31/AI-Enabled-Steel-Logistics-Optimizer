const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  predictionType: {
    type: String,
    enum: ['demurrage', 'port-congestion', 'stock-level', 'arrival-time'],
    required: true,
    index: true
  },
  targetEntity: {
    type: {
      type: String,
      required: true
    },
    id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    }
  },
  inputData: mongoose.Schema.Types.Mixed,
  prediction: {
    value: {
      type: Number,
      required: true
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100
    }, // percentage
    range: {
      min: Number,
      max: Number
    }
  },
  factors: [{
    name: String,
    impact: Number, // percentage
    description: String
  }],
  recommendations: [String],
  accuracy: {
    historicalAccuracy: Number, // percentage
    lastValidation: Date
  },
  validUntil: Date
}, {
  timestamps: true
});

// Index for querying recent predictions
predictionSchema.index({ predictionType: 1, createdAt: -1 });

module.exports = mongoose.model('Prediction', predictionSchema);
