const mongoose = require('mongoose');

const routeProfileSchema = new mongoose.Schema({
    origin: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    destination: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    distanceNm: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Distance in nautical miles'
    },
    typicalSpeedKts: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Typical vessel speed in knots'
    },
    typicalHours: {
        type: Number,
        min: 0,
        comment: 'Typical transit time in hours'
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
routeProfileSchema.index({ origin: 1, destination: 1, effectiveFrom: -1 });

// Calculate typical hours if not provided
routeProfileSchema.pre('save', function (next) {
    if (!this.typicalHours && this.distanceNm && this.typicalSpeedKts) {
        this.typicalHours = this.distanceNm / this.typicalSpeedKts;
    }
    next();
});

// Method to find active route profile at a specific date
routeProfileSchema.statics.findActiveRoute = async function (origin, destination, useDate = new Date()) {
    return this.findOne({
        origin: origin.toUpperCase(),
        destination: destination.toUpperCase(),
        effectiveFrom: { $lte: useDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: useDate } }
        ],
        isActive: true
    }).sort({ effectiveFrom: -1 });
};

module.exports = mongoose.model('RouteProfile', routeProfileSchema);
