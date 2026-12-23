const mongoose = require('mongoose');

const rakeSchema = new mongoose.Schema({
    rakeId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        index: true
    },
    rakeType: {
        type: String,
        required: true,
        enum: ['BOXN', 'BOBRN', 'BCN', 'BCNA', 'BCNHL'],
        index: true
    },
    capacityTons: {
        type: Number,
        required: true,
        min: 0
    },
    tareWeightTons: {
        type: Number,
        required: true,
        min: 0
    },
    owner: {
        type: String,
        required: true,
        enum: ['IR', 'PRIVATE', 'LEASED']
    },
    availableFrom: {
        type: Date,
        required: true,
        index: true
    },
    homeDepot: {
        type: String,
        required: true,
        trim: true
    },
    currentLocation: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    maxLoadTons: {
        type: Number,
        required: true,
        min: 0
    },
    status: {
        type: String,
        enum: ['ACTIVE', 'MAINTENANCE', 'RETIRED', 'RESERVED'],
        default: 'ACTIVE',
        index: true
    },
    notes: {
        type: String,
        trim: true
    },
    lastMaintenanceDate: {
        type: Date
    },
    nextMaintenanceDue: {
        type: Date
    }
}, {
    timestamps: true
});

// Indexes
rakeSchema.index({ rakeType: 1, status: 1, currentLocation: 1 });
rakeSchema.index({ availableFrom: 1, status: 1 });

// Static method to get available rakes
rakeSchema.statics.getAvailableRakes = async function (filters = {}) {
    const query = { status: 'ACTIVE' };

    if (filters.rakeType) {
        query.rakeType = filters.rakeType;
    }

    if (filters.currentLocation) {
        query.currentLocation = filters.currentLocation;
    }

    if (filters.availableFrom) {
        query.availableFrom = { $lte: new Date(filters.availableFrom) };
    }

    return this.find(query).sort({ availableFrom: 1 });
};

// Method to check if rake is available
rakeSchema.methods.isAvailable = function (startTime, endTime) {
    if (this.status !== 'ACTIVE') {
        return false;
    }

    if (this.availableFrom > new Date(startTime)) {
        return false;
    }

    return true;
};

module.exports = mongoose.model('Rake', rakeSchema);
