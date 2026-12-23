const mongoose = require('mongoose');

const portStorageRateSchema = new mongoose.Schema({
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    storagePerTonPerDayInr: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Storage charge per ton per day in INR'
    },
    freeStorageDays: {
        type: Number,
        required: true,
        min: 0,
        default: 0,
        comment: 'Number of free storage days before charges apply'
    },
    overflowPenaltyPerTonPerDayInr: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Additional penalty per ton per day when capacity exceeded'
    },
    capacityTons: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Maximum storage capacity in metric tons'
    },
    handlingIncluded: {
        type: Boolean,
        default: false,
        comment: 'Whether handling charges are included in storage rate'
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
portStorageRateSchema.index({ portCode: 1, effectiveFrom: -1 });

// Static method to get active storage rate for a port
portStorageRateSchema.statics.getActiveRate = async function (portCode, asOfDate = new Date()) {
    return this.findOne({
        portCode: portCode.toUpperCase(),
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    }).sort({ effectiveFrom: -1 });
};

module.exports = mongoose.model('PortStorageRate', portStorageRateSchema);
