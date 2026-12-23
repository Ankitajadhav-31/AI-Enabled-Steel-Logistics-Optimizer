const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['stock', 'quality', 'demurrage', 'delay', 'congestion', 'weather', 'rake', 'system'],
    required: true,
    index: true
  },
  severity: {
    type: String,
    enum: ['info', 'warning', 'critical'],
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  relatedEntity: {
    type: {
      type: String,
      enum: ['vessel', 'port', 'plant', 'optimization']
    },
    id: mongoose.Schema.Types.ObjectId
  },
  isRead: {
    type: Boolean,
    default: false,
    index: true
  },
  isResolved: {
    type: Boolean,
    default: false
  },
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolvedAt: Date,
  assignedTo: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  priority: {
    type: Number,
    min: 1,
    max: 5,
    default: 3
  },
  expiresAt: Date
}, {
  timestamps: true
});

// Compound index for efficient querying
alertSchema.index({ isRead: 1, severity: 1, createdAt: -1 });
alertSchema.index({ type: 1, createdAt: -1 });

// Auto-expire alerts after 90 days if resolved
alertSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Alert', alertSchema);
