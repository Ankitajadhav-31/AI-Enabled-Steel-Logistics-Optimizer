const mongoose = require('mongoose');

const demurrageRateSchema = new mongoose.Schema({
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    rateUsdPerDay: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Demurrage rate per vessel per day in USD'
    },
    laytimeHoursDefault: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Default allowed laytime in hours'
    },
    freeDays: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Free days for cargo storage before detention applies'
    },
    detentionRatePerTonPerDay: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Detention rate per ton per day in USD'
    },
    dischargeRateTpd: {
        type: Number,
        min: 0,
        comment: 'Default discharge rate in tons per day (fallback)'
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

// Compound index for efficient queries
demurrageRateSchema.index({ portCode: 1, effectiveFrom: -1 });

// Static method to get active rate for a port on a specific date
demurrageRateSchema.statics.getActiveRate = async function (portCode, useDate = new Date()) {
    return this.findOne({
        portCode: portCode.toUpperCase(),
        effectiveFrom: { $lte: useDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: useDate } }
        ]
    }).sort({ effectiveFrom: -1 });
};

module.exports = mongoose.model('DemurrageRate', demurrageRateSchema);
