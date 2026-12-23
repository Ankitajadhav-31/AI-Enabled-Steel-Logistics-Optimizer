const mongoose = require('mongoose');

const rakeEventLogSchema = new mongoose.Schema({
    rakeId: {
        type: String,
        required: true,
        ref: 'Rake',
        index: true
    },
    eventType: {
        type: String,
        required: true,
        enum: [
            'CREATED',
            'RESERVED',
            'RELEASED',
            'LOADING_STARTED',
            'LOADING_COMPLETED',
            'TRANSIT_STARTED',
            'TRANSIT_COMPLETED',
            'UNLOADING_STARTED',
            'UNLOADING_COMPLETED',
            'MAINTENANCE_STARTED',
            'MAINTENANCE_COMPLETED',
            'LOCATION_CHANGED',
            'STATUS_CHANGED',
            'CANCELLED'
        ],
        index: true
    },
    timestamp: {
        type: Date,
        required: true,
        default: Date.now,
        index: true
    },
    portCode: {
        type: String,
        uppercase: true,
        trim: true
    },
    scheduleId: {
        type: String,
        ref: 'RakeSchedule'
    },
    planId: {
        type: String,
        ref: 'Plan'
    },
    detail: {
        type: mongoose.Schema.Types.Mixed,
        comment: 'Additional event details as JSON'
    },
    recordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    notes: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

// Indexes
rakeEventLogSchema.index({ rakeId: 1, timestamp: -1 });
rakeEventLogSchema.index({ eventType: 1, timestamp: -1 });
rakeEventLogSchema.index({ scheduleId: 1, timestamp: -1 });

// Static method to get rake history
rakeEventLogSchema.statics.getRakeHistory = async function (rakeId, options = {}) {
    const query = { rakeId };

    if (options.startDate) {
        query.timestamp = { $gte: new Date(options.startDate) };
    }

    if (options.endDate) {
        query.timestamp = query.timestamp || {};
        query.timestamp.$lte = new Date(options.endDate);
    }

    if (options.eventType) {
        query.eventType = options.eventType;
    }

    const limit = options.limit || 100;

    return this.find(query)
        .sort({ timestamp: -1 })
        .limit(limit)
        .populate('recordedBy', 'name email');
};

// Static method to log event
rakeEventLogSchema.statics.logEvent = async function (eventData) {
    const event = new this(eventData);
    return event.save();
};

module.exports = mongoose.model('RakeEventLog', rakeEventLogSchema);
