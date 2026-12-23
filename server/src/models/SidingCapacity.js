const mongoose = require('mongoose');

const sidingCapacitySchema = new mongoose.Schema({
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    sidingId: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    maxRakesSimultaneous: {
        type: Number,
        required: true,
        min: 1
    },
    currentOccupancy: {
        type: Number,
        default: 0,
        min: 0
    },
    notes: {
        type: String,
        trim: true
    },
    effectiveFrom: {
        type: Date,
        default: Date.now,
        index: true
    },
    effectiveTo: {
        type: Date
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    }
}, {
    timestamps: true
});

// Compound indexes
sidingCapacitySchema.index({ portCode: 1, sidingId: 1 }, { unique: true });
sidingCapacitySchema.index({ portCode: 1, isActive: 1 });

// Static method to get capacity for port
sidingCapacitySchema.statics.getPortCapacity = async function (portCode, asOfDate = new Date()) {
    const sidings = await this.find({
        portCode: portCode.toUpperCase(),
        isActive: true,
        effectiveFrom: { $lte: asOfDate },
        $or: [
            { effectiveTo: null },
            { effectiveTo: { $gte: asOfDate } }
        ]
    });

    if (sidings.length === 0) {
        return {
            totalCapacity: 0,
            currentOccupancy: 0,
            available: 0,
            sidings: []
        };
    }

    const totalCapacity = sidings.reduce((sum, s) => sum + s.maxRakesSimultaneous, 0);
    const currentOccupancy = sidings.reduce((sum, s) => sum + s.currentOccupancy, 0);

    return {
        totalCapacity,
        currentOccupancy,
        available: totalCapacity - currentOccupancy,
        sidings: sidings.map(s => ({
            sidingId: s.sidingId,
            capacity: s.maxRakesSimultaneous,
            occupancy: s.currentOccupancy,
            available: s.maxRakesSimultaneous - s.currentOccupancy
        }))
    };
};

// Method to check if capacity available
sidingCapacitySchema.methods.hasCapacity = function (rakesNeeded = 1) {
    return (this.maxRakesSimultaneous - this.currentOccupancy) >= rakesNeeded;
};

// Method to reserve capacity
sidingCapacitySchema.methods.reserveCapacity = async function (rakesCount = 1) {
    if (!this.hasCapacity(rakesCount)) {
        throw new Error('Insufficient siding capacity');
    }

    this.currentOccupancy += rakesCount;
    return this.save();
};

// Method to release capacity
sidingCapacitySchema.methods.releaseCapacity = async function (rakesCount = 1) {
    this.currentOccupancy = Math.max(0, this.currentOccupancy - rakesCount);
    return this.save();
};

module.exports = mongoose.model('SidingCapacity', sidingCapacitySchema);
