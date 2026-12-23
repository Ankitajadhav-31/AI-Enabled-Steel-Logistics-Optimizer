const mongoose = require('mongoose');

const vesselCharterSchema = new mongoose.Schema({
    vesselType: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true,
        comment: 'e.g., HANDYSIZE, PANAMAX, CAPESIZE'
    },
    deadweight: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Deadweight tonnage (DWT)'
    },
    dailyCharterUsd: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Daily charter rate in USD'
    },
    fuelConsumptionTonsPerDay: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Fuel consumption in tons per day'
    },
    serviceSpeedKts: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Service speed in knots'
    },
    slowSteamingSpeedKts: {
        type: Number,
        min: 0,
        comment: 'Slow steaming speed in knots'
    },
    effectiveFrom: {
        type: Date,
        required: true,
        index: true
    },
    effectiveTo: {
        type: Date,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Compound index for efficient lookups
vesselCharterSchema.index({ vesselType: 1, effectiveFrom: -1 });

// Method to find active vessel charter at a specific date
vesselCharterSchema.statics.findActiveCharter = async function (vesselType, useDate = new Date()) {
    return this.findOne({
        vesselType: vesselType.toUpperCase(),
        effectiveFrom: { $lte: useDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: useDate } }
        ],
        isActive: true
    }).sort({ effectiveFrom: -1 });
};

module.exports = mongoose.model('VesselCharter', vesselCharterSchema);
