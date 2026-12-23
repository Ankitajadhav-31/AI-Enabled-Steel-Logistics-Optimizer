const mongoose = require('mongoose');

const rateOceanSchema = new mongoose.Schema({
    loadPortCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    toPortCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    freightUsdPerTon: {
        type: Number,
        required: true,
        min: 0
    },
    freightType: {
        type: String,
        enum: ['PER_TON', 'FLAT', 'PER_VESSEL'],
        default: 'PER_TON',
        required: true
    },
    laneCode: {
        type: String,
        uppercase: true,
        trim: true,
        index: true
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
    notes: {
        type: String,
        maxlength: 500
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Compound index for efficient lookups
rateOceanSchema.index({ loadPortCode: 1, toPortCode: 1, effectiveFrom: -1 });

// Method to find active rate for a route at a specific date
rateOceanSchema.statics.findActiveRate = async function (loadPort, toPort, useDate = new Date()) {
    return this.findOne({
        loadPortCode: loadPort.toUpperCase(),
        toPortCode: toPort.toUpperCase(),
        effectiveFrom: { $lte: useDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: useDate } }
        ],
        isActive: true
    }).sort({ effectiveFrom: -1 });
};

module.exports = mongoose.model('RateOcean', rateOceanSchema);
