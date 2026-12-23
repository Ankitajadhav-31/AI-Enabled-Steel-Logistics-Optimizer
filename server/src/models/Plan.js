/**
 * Plan Model - Live plan pointer & metadata
 */

const mongoose = require('mongoose');

const planSchema = new mongoose.Schema({
    planId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    name: {
        type: String,
        required: true
    },
    currentVersionId: {
        type: String,
        index: true
    },
    status: {
        type: String,
        enum: ['DRAFT', 'SIMULATED', 'SUBMITTED', 'APPROVED', 'ACTIVE', 'COMPLETED', 'ARCHIVED'],
        default: 'DRAFT',
        index: true
    },
    lastUpdated: {
        type: Date,
        default: Date.now,
        index: true
    },
    tags: [{
        type: String,
        index: true
    }],
    owners: [{
        type: String,
        required: true,
        index: true
    }],
    coverage: {
        plants: [String],
        ports: [String]
    },
    activeFrom: {
        type: Date,
        index: true
    },
    activeTo: {
        type: Date,
        index: true
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

// Indexes
planSchema.index({ status: 1, lastUpdated: -1 });
planSchema.index({ owners: 1, status: 1 });
planSchema.index({ tags: 1, status: 1 });
planSchema.index({ 'coverage.plants': 1 });
planSchema.index({ 'coverage.ports': 1 });

// Static methods
planSchema.statics.findByOwner = function (userId, options = {}) {
    const query = { owners: userId };
    if (options.status) query.status = options.status;
    return this.find(query).sort({ lastUpdated: -1 });
};

planSchema.statics.findActive = function () {
    return this.find({ status: 'ACTIVE' }).sort({ activeFrom: -1 });
};

planSchema.statics.findByPlant = function (plantCode) {
    return this.find({ 'coverage.plants': plantCode }).sort({ lastUpdated: -1 });
};

module.exports = mongoose.model('Plan', planSchema);
