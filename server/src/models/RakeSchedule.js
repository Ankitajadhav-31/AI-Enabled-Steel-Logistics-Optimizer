const mongoose = require('mongoose');

const rakeScheduleSchema = new mongoose.Schema({
    scheduleId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        index: true
    },
    rakeId: {
        type: String,
        required: true,
        ref: 'Rake',
        index: true
    },
    planId: {
        type: String,
        ref: 'Plan',
        index: true
    },
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    plantCode: {
        type: String,
        uppercase: true,
        trim: true
    },
    loadTons: {
        type: Number,
        required: true,
        min: 0
    },
    scheduledStart: {
        type: Date,
        required: true,
        index: true
    },
    scheduledEnd: {
        type: Date,
        required: true,
        index: true
    },
    actualStart: {
        type: Date
    },
    actualEnd: {
        type: Date
    },
    status: {
        type: String,
        required: true,
        enum: ['SCHEDULED', 'LOADING', 'IN_TRANSIT', 'UNLOADING', 'COMPLETED', 'CANCELLED', 'DELAYED'],
        default: 'SCHEDULED',
        index: true
    },
    slotId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RakeAvailabilitySlot'
    },
    turnaroundHours: {
        type: Number,
        min: 0
    },
    delayHours: {
        type: Number,
        default: 0,
        min: 0
    },
    notes: {
        type: String,
        trim: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// Indexes
rakeScheduleSchema.index({ rakeId: 1, scheduledStart: 1, scheduledEnd: 1 });
rakeScheduleSchema.index({ portCode: 1, status: 1, scheduledStart: 1 });
rakeScheduleSchema.index({ planId: 1, status: 1 });
rakeScheduleSchema.index({ status: 1, scheduledStart: 1 });

// Static method to find schedules in time range
rakeScheduleSchema.statics.findInTimeRange = async function (startTime, endTime, filters = {}) {
    const query = {
        $or: [
            { scheduledStart: { $gte: new Date(startTime), $lte: new Date(endTime) } },
            { scheduledEnd: { $gte: new Date(startTime), $lte: new Date(endTime) } },
            {
                scheduledStart: { $lte: new Date(startTime) },
                scheduledEnd: { $gte: new Date(endTime) }
            }
        ]
    };

    if (filters.portCode) {
        query.portCode = filters.portCode.toUpperCase();
    }

    if (filters.rakeId) {
        query.rakeId = filters.rakeId;
    }

    if (filters.status) {
        query.status = filters.status;
    }

    return this.find(query).sort({ scheduledStart: 1 });
};

// Method to calculate actual duration
rakeScheduleSchema.methods.getActualDuration = function () {
    if (this.actualStart && this.actualEnd) {
        return (this.actualEnd - this.actualStart) / (1000 * 60 * 60); // hours
    }
    return null;
};

// Method to calculate scheduled duration
rakeScheduleSchema.methods.getScheduledDuration = function () {
    return (this.scheduledEnd - this.scheduledStart) / (1000 * 60 * 60); // hours
};

// Method to mark as completed
rakeScheduleSchema.methods.complete = async function (actualEnd) {
    this.status = 'COMPLETED';
    this.actualEnd = actualEnd || new Date();

    if (this.actualStart) {
        const scheduledDuration = this.getScheduledDuration();
        const actualDuration = (this.actualEnd - this.actualStart) / (1000 * 60 * 60);
        this.delayHours = Math.max(0, actualDuration - scheduledDuration);
    }

    return this.save();
};

module.exports = mongoose.model('RakeSchedule', rakeScheduleSchema);
