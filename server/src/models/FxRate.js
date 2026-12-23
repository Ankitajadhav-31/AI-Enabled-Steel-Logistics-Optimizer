const mongoose = require('mongoose');

const fxRateSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        index: true
    },
    base: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        default: 'USD',
        comment: 'Base currency code (ISO 4217)'
    },
    target: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        comment: 'Target currency code (ISO 4217)'
    },
    rate: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Exchange rate: 1 base = rate * target'
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Compound index for efficient lookups
fxRateSchema.index({ date: -1, base: 1, target: 1 });
fxRateSchema.index({ base: 1, target: 1, date: -1 });

// Method to find latest FX rate at or before a specific date
fxRateSchema.statics.findLatestRate = async function (base, target, useDate = new Date()) {
    return this.findOne({
        base: base.toUpperCase(),
        target: target.toUpperCase(),
        date: { $lte: useDate },
        isActive: true
    }).sort({ date: -1 });
};

// Method to convert amount from base to target currency
fxRateSchema.statics.convert = async function (amount, base, target, useDate = new Date()) {
    if (base.toUpperCase() === target.toUpperCase()) {
        return amount;
    }

    const fxRate = await this.findLatestRate(base, target, useDate);

    if (!fxRate) {
        throw new Error(`No FX rate found for ${base} to ${target} at ${useDate}`);
    }

    return amount * fxRate.rate;
};

module.exports = mongoose.model('FxRate', fxRateSchema);
