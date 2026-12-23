const mongoose = require('mongoose');

const operationalUpdateSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['rake', 'vessel', 'exception', 'status', 'location'],
        required: true
    },
    itemId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        refPath: 'itemModel'
    },
    itemModel: {
        type: String,
        required: true,
        enum: ['Rake', 'Vessel']
    },
    updateType: {
        type: String,
        enum: ['location', 'status', 'progress', 'exception', 'arrival', 'departure', 'loading', 'unloading'],
        required: true
    },
    oldValue: mongoose.Schema.Types.Mixed,
    newValue: mongoose.Schema.Types.Mixed,
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    location: {
        type: {
            type: String,
            enum: ['Point'],
            default: 'Point'
        },
        coordinates: [Number],
        name: String
    },
    notes: String,
    exception: {
        type: {
            type: String,
            enum: ['weather', 'equipment', 'railway-block', 'quality', 'delay', 'other']
        },
        severity: {
            type: String,
            enum: ['low', 'medium', 'high', 'critical']
        },
        description: String,
        estimatedDelay: Number, // in hours
        resolution: String,
        resolvedAt: Date
    },
    metadata: {
        source: String, // 'manual', 'gps', 'system'
        confidence: Number, // 0-100
        verified: {
            type: Boolean,
            default: false
        }
    }
}, {
    timestamps: true
});

// Indexes
operationalUpdateSchema.index({ type: 1, timestamp: -1 });
operationalUpdateSchema.index({ itemId: 1, timestamp: -1 });
operationalUpdateSchema.index({ updatedBy: 1 });
operationalUpdateSchema.index({ 'exception.severity': 1, 'exception.resolvedAt': 1 });

module.exports = mongoose.model('OperationalUpdate', operationalUpdateSchema);
