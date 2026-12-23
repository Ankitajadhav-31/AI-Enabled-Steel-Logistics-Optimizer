const mongoose = require('mongoose');

const weatherDelaySchema = new mongoose.Schema({
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    startTime: {
        type: Date,
        required: true,
        index: true
    },
    endTime: {
        type: Date,
        required: true
    },
    severity: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
        required: true
    },
    eventType: {
        type: String,
        enum: ['TIDE', 'WIND', 'VISIBILITY', 'RAIN', 'CYCLONE', 'FOG', 'SWELL'],
        required: true
    },
    source: {
        type: String,
        enum: ['MANUAL', 'WEATHER_API', 'PORT_AUTHORITY', 'VESSEL_REPORT'],
        default: 'MANUAL'
    },
    impactedVessels: [{
        type: String,
        comment: 'Vessel IDs affected by this weather event'
    }],
    description: {
        type: String,
        trim: true
    },
    recordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// Compound index for efficient time-range queries
weatherDelaySchema.index({ portCode: 1, startTime: 1, endTime: 1 });

// Static method to get weather delays for a port in a time range
weatherDelaySchema.statics.getDelaysInRange = async function (portCode, startTime, endTime) {
    return this.find({
        portCode: portCode.toUpperCase(),
        $or: [
            // Weather event overlaps with the time range
            {
                startTime: { $lte: endTime },
                endTime: { $gte: startTime }
            }
        ]
    }).sort({ startTime: 1 });
};

// Virtual for duration in hours
weatherDelaySchema.virtual('durationHours').get(function () {
    if (this.startTime && this.endTime) {
        return (this.endTime - this.startTime) / (1000 * 60 * 60);
    }
    return 0;
});

weatherDelaySchema.set('toJSON', { virtuals: true });
weatherDelaySchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('WeatherDelay', weatherDelaySchema);
