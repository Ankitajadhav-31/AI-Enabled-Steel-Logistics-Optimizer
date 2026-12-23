const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['cost-analysis', 'operations', 'quality', 'financial', 'performance'],
    required: true
  },
  format: {
    type: String,
    enum: ['pdf', 'excel', 'csv'],
    default: 'pdf'
  },
  dateRange: {
    start: Date,
    end: Date
  },
  filters: mongoose.Schema.Types.Mixed,
  data: mongoose.Schema.Types.Mixed,
  fileUrl: String,
  fileSize: Number,
  status: {
    type: String,
    enum: ['generating', 'completed', 'failed'],
    default: 'generating'
  },
  generatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  downloadCount: {
    type: Number,
    default: 0
  },
  expiresAt: Date
}, {
  timestamps: true
});

// Index for querying reports
reportSchema.index({ type: 1, createdAt: -1 });
reportSchema.index({ generatedBy: 1, createdAt: -1 });

module.exports = mongoose.model('Report', reportSchema);
