const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  action: {
    type: String,
    required: true,
    index: true
  }, // e.g., "plan.approve", "vessel.update", "user.create"
  resourceType: {
    type: String,
    required: true,
    index: true
  }, // "Plan", "Vessel", "Rake", "User", etc.
  resourceId: {
    type: String,
    index: true
  },
  details: {
    type: mongoose.Schema.Types.Mixed
  }, // Store relevant data (before/after for updates)
  changes: {
    before: mongoose.Schema.Types.Mixed,
    after: mongoose.Schema.Types.Mixed
  },
  reason: String, // For overrides and critical actions
  ip: String,
  userAgent: String,
  status: {
    type: String,
    enum: ['success', 'failure', 'pending'],
    default: 'success'
  },
  errorMessage: String
}, {
  timestamps: true
});

// Indexes for efficient querying
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1 });

// Static method to log action
auditLogSchema.statics.log = async function (data) {
  try {
    return await this.create({
      userId: data.userId,
      action: data.action,
      resourceType: data.resourceType,
      resourceId: data.resourceId,
      details: data.details,
      changes: data.changes,
      reason: data.reason,
      ip: data.ip,
      userAgent: data.userAgent,
      status: data.status || 'success',
      errorMessage: data.errorMessage
    });
  } catch (error) {
    console.error('Failed to create audit log:', error);
    // Don't throw - audit logging should not break the main flow
  }
};

module.exports = mongoose.model('AuditLog', auditLogSchema);
