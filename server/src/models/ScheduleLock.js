/**
 * ScheduleLock Model
 * Optimistic locking for schedule edits
 */

const mongoose = require('mongoose');

const scheduleLockSchema = new mongoose.Schema({
    lockId: { type: String, required: true, unique: true, index: true },

    // What is locked
    resourceType: {
        type: String,
        enum: ['SCHEDULE', 'ASSIGNMENT', 'MONTHLY_PLAN', 'MONTHLY_VERSION'],
        required: true
    },
    resourceId: { type: String, required: true, index: true },

    // Lock owner
    lockedBy: { type: String, required: true },
    lockedByName: String,
    lockedByRole: String,

    // Lock timing
    lockedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },

    // Lock reason
    reason: String,
    operation: String, // e.g., 'EDIT', 'APPROVE', 'EXPAND'

    // Status
    isActive: { type: Boolean, default: true },
    releasedAt: Date,
    releasedBy: String,
    releaseReason: String
}, {
    timestamps: true
});

// Index for cleanup
scheduleLockSchema.index({ expiresAt: 1 });
scheduleLockSchema.index({ resourceType: 1, resourceId: 1, isActive: 1 });

// Static methods
scheduleLockSchema.statics.acquireLock = async function (resourceType, resourceId, userId, userName, durationMinutes = 15, reason = '') {
    const lockId = `LOCK-${resourceType}-${resourceId}-${Date.now()}`;
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

    // Check for existing active lock
    const existingLock = await this.findOne({
        resourceType,
        resourceId,
        isActive: true,
        expiresAt: { $gt: new Date() }
    });

    if (existingLock && existingLock.lockedBy !== userId) {
        return {
            success: false,
            error: 'Resource is locked',
            lockedBy: existingLock.lockedByName || existingLock.lockedBy,
            expiresAt: existingLock.expiresAt
        };
    }

    // Release any expired locks
    await this.updateMany(
        { resourceType, resourceId, isActive: true, expiresAt: { $lte: new Date() } },
        { isActive: false, releaseReason: 'EXPIRED' }
    );

    // Create new lock
    const lock = await this.create({
        lockId,
        resourceType,
        resourceId,
        lockedBy: userId,
        lockedByName: userName,
        expiresAt,
        reason,
        isActive: true
    });

    return { success: true, lock };
};

scheduleLockSchema.statics.releaseLock = async function (resourceType, resourceId, userId) {
    const result = await this.updateOne(
        { resourceType, resourceId, lockedBy: userId, isActive: true },
        { isActive: false, releasedAt: new Date(), releasedBy: userId, releaseReason: 'MANUAL' }
    );
    return result.modifiedCount > 0;
};

scheduleLockSchema.statics.checkLock = async function (resourceType, resourceId) {
    const lock = await this.findOne({
        resourceType,
        resourceId,
        isActive: true,
        expiresAt: { $gt: new Date() }
    });
    return lock;
};

module.exports = mongoose.model('ScheduleLock', scheduleLockSchema);
