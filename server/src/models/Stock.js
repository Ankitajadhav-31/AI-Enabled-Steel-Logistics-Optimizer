const mongoose = require('mongoose');

const stockSchema = new mongoose.Schema({
  plant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plant',
    required: true,
  },
  material: {
    type: String,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  unit: String,
  grade: String,
  ageingDays: Number,
  location: String,
  batchNumber: String,
  lastReplenishment: Date,
  nextReplenishmentDue: Date,
  status: {
    type: String,
    enum: ['good', 'ageing', 'critical'],
    default: 'good',
  },
}, {
  timestamps: true,
});

stockSchema.index({ plant: 1, material: 1 });

module.exports = mongoose.model('Stock', stockSchema);
