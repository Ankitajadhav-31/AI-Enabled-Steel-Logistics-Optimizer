const mongoose = require('mongoose');

const dispatchAllocationSchema = new mongoose.Schema({
    planId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plan',
        index: true,
        comment: 'Associated plan ID'
    },
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    allocationLines: [{
        lotId: {
            type: String,
            required: true,
            comment: 'Stock lot ID'
        },
        assignedTons: {
            type: Number,
            required: true,
            min: 0,
            comment: 'Tons allocated from this lot'
        },
        qualityGrade: {
            type: String,
            comment: 'Quality grade of allocated stock'
        },
        arrivalDate: {
            type: Date,
            comment: 'Lot arrival date (for reference)'
        },
        ageDaysAtAllocation: {
            type: Number,
            comment: 'Age of lot when allocated'
        }
    }],
    totalTons: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Total tons allocated'
    },
    allocationMode: {
        type: String,
        enum: ['FIFO', 'LIFO', 'MANUAL', 'QUALITY_BASED'],
        default: 'FIFO'
    },
    status: {
        type: String,
        enum: ['PLANNED', 'CONFIRMED', 'DISPATCHED', 'CANCELLED'],
        default: 'PLANNED',
        index: true
    },
    dispatchDate: {
        type: Date,
        comment: 'Planned or actual dispatch date'
    },
    destination: {
        type: String,
        comment: 'Destination plant or location'
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    confirmedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    confirmedAt: {
        type: Date
    },
    notes: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

// Compound indexes for efficient queries
dispatchAllocationSchema.index({ planId: 1, status: 1 });
dispatchAllocationSchema.index({ portCode: 1, status: 1, createdAt: -1 });
dispatchAllocationSchema.index({ 'allocationLines.lotId': 1 });

// Virtual for allocation line count
dispatchAllocationSchema.virtual('lotCount').get(function () {
    return this.allocationLines ? this.allocationLines.length : 0;
});

// Method to confirm allocation
dispatchAllocationSchema.methods.confirm = async function (userId) {
    this.status = 'CONFIRMED';
    this.confirmedBy = userId;
    this.confirmedAt = new Date();
    return this.save();
};

// Method to cancel allocation
dispatchAllocationSchema.methods.cancel = async function () {
    this.status = 'CANCELLED';
    return this.save();
};

dispatchAllocationSchema.set('toJSON', { virtuals: true });
dispatchAllocationSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('DispatchAllocation', dispatchAllocationSchema);
