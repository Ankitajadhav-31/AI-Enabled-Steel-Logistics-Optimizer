/**
 * PlanLock Model - Optimistic locking during editing
 */

const mongoose = require('mongoose');

const planLockSchema = new mongoose.Schema({
    lockId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    planId: {
        type: String,
        required: true,
        index: true
    },
    userId: {
        type: String,
        required: true,
        index: true
    },
    expiresAt: {
        type: Date,
        required: true,
        index: true
    },
    metadata: {
        sessionId: String,
        ip: String,
        userAgent: String
    }
}, {
    timestamps: true
});

// TTL index for automatic cleanup
planLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static methods
planLockSchema.statics.findActiveLock = function (planId) {
    return this.findOne({
        planId,
        expiresAt: { $gt: new Date() }
    });
};

planLockSchema.statics.cleanupExpired = function () {
    return this.deleteMany({
        expiresAt: { $lte: new Date() }
    });
};

module.exports = mongoose.model('PlanLock', planLockSchema);
