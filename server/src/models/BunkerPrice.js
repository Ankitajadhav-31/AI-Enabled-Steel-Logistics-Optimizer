const mongoose = require('mongoose');

const bunkerPriceSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        index: true
    },
    fuelType: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        enum: ['VLSFO', 'HSFO', 'HFO', 'MGO', 'LNG'],
        comment: 'VLSFO=Very Low Sulphur Fuel Oil, HSFO=High Sulphur Fuel Oil, HFO=Heavy Fuel Oil, MGO=Marine Gas Oil'
    },
    usdPerTon: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Price in USD per metric ton'
    },
    port: {
        type: String,
        uppercase: true,
        trim: true,
        comment: 'Optional: specific port for bunker price'
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Compound index for efficient lookups
bunkerPriceSchema.index({ date: -1, fuelType: 1 });
bunkerPriceSchema.index({ fuelType: 1, date: -1 });

// Method to find latest bunker price for a fuel type at or before a specific date
bunkerPriceSchema.statics.findLatestPrice = async function (fuelType, useDate = new Date(), port = null) {
    const query = {
        fuelType: fuelType.toUpperCase(),
        date: { $lte: useDate },
        isActive: true
    };

    if (port) {
        query.port = port.toUpperCase();
    }

    return this.findOne(query).sort({ date: -1 });
};

module.exports = mongoose.model('BunkerPrice', bunkerPriceSchema);
