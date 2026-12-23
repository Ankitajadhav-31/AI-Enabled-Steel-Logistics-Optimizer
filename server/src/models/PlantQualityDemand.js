const mongoose = require('mongoose');

const plantQualityDemandSchema = new mongoose.Schema({
    plantId: {
        type: String,
        required: true,
        ref: 'Plant',
        index: true
    },
    productType: {
        type: String,
        required: true,
        enum: ['COAL', 'LIMESTONE'],
        index: true
    },
    requiredTons: {
        type: Number,
        required: true,
        min: 0
    },
    deliveryWindowStart: {
        type: Date,
        required: true,
        index: true
    },
    deliveryWindowEnd: {
        type: Date,
        required: true,
        index: true
    },
    qualitySpecRef: {
        type: String,
        ref: 'QualitySpec',
        required: true
    },
    status: {
        type: String,
        enum: ['PENDING', 'PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
        default: 'PENDING',
        index: true
    },
    allocatedTons: {
        type: Number,
        default: 0,
        min: 0
    },
    notes: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

// Indexes
plantQualityDemandSchema.index({ plantId: 1, productType: 1, status: 1 });
plantQualityDemandSchema.index({ deliveryWindowStart: 1, deliveryWindowEnd: 1 });
plantQualityDemandSchema.index({ status: 1, deliveryWindowStart: 1 });

// Virtual for remaining tons
plantQualityDemandSchema.virtual('remainingTons').get(function () {
    return Math.max(0, this.requiredTons - this.allocatedTons);
});

// Virtual for fulfillment percentage
plantQualityDemandSchema.virtual('fulfillmentPct').get(function () {
    if (this.requiredTons === 0) return 0;
    return (this.allocatedTons / this.requiredTons * 100).toFixed(1);
});

// Static method to get active demands
plantQualityDemandSchema.statics.getActiveDemands = async function (filters = {}) {
    const query = { status: { $in: ['PENDING', 'PLANNED', 'IN_PROGRESS'] } };

    if (filters.plantId) {
        query.plantId = filters.plantId;
    }

    if (filters.productType) {
        query.productType = filters.productType;
    }

    if (filters.startDate) {
        query.deliveryWindowEnd = { $gte: new Date(filters.startDate) };
    }

    return this.find(query)
        .populate('qualitySpecRef')
        .sort({ deliveryWindowStart: 1 });
};

// Method to allocate tons
plantQualityDemandSchema.methods.allocate = async function (tons) {
    if (tons < 0) {
        throw new Error('Cannot allocate negative tons');
    }

    const newAllocated = this.allocatedTons + tons;

    if (newAllocated > this.requiredTons) {
        throw new Error(`Allocation would exceed required tons (${this.requiredTons})`);
    }

    this.allocatedTons = newAllocated;

    if (this.allocatedTons >= this.requiredTons) {
        this.status = 'COMPLETED';
    } else if (this.allocatedTons > 0) {
        this.status = 'IN_PROGRESS';
    }

    return this.save();
};

// Ensure virtuals are included in JSON
plantQualityDemandSchema.set('toJSON', { virtuals: true });
plantQualityDemandSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('PlantQualityDemand', plantQualityDemandSchema);
