const mongoose = require('mongoose');

const rakeRequestSchema = new mongoose.Schema({
    requestId: {
        type: String,
        unique: true,
        required: true
    },
    requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    route: {
        from: {
            type: String,
            required: true,
            trim: true
        },
        to: {
            type: String,
            required: true,
            trim: true
        },
        distance: Number
    },
    quantity: {
        type: Number,
        required: true,
        min: 0
    },
    cargoType: {
        type: String,
        default: 'Coking Coal'
    },
    requestDate: {
        type: Date,
        default: Date.now
    },
    requiredDate: {
        type: Date,
        required: true
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium'
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'fulfilled', 'cancelled'],
        default: 'pending'
    },
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    approvalDate: Date,
    rejectionReason: String,
    assignedRakes: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Rake'
    }],
    notes: String,
    metadata: {
        vesselId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Vessel'
        },
        plantId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Plant'
        },
        urgencyReason: String
    }
}, {
    timestamps: true
});

// Auto-generate requestId
rakeRequestSchema.pre('save', async function (next) {
    if (!this.requestId) {
        const count = await mongoose.model('RakeRequest').countDocuments();
        this.requestId = `RR-${Date.now()}-${count + 1}`;
    }
    next();
});

// Index for status queries
rakeRequestSchema.index({ status: 1, priority: -1 });
rakeRequestSchema.index({ requestedBy: 1 });

module.exports = mongoose.model('RakeRequest', rakeRequestSchema);
