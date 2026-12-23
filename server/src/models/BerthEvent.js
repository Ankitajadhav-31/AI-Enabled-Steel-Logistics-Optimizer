const mongoose = require('mongoose');

const berthEventSchema = new mongoose.Schema({
    vesselId: {
        type: String,
        required: true,
        trim: true,
        index: true,
        comment: 'Vessel identifier or name'
    },
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    arrivalTime: {
        type: Date,
        required: true,
        comment: 'ETA or actual arrival time at port'
    },
    anchorageStart: {
        type: Date,
        comment: 'Time vessel dropped anchor (waiting for berth)'
    },
    berthStart: {
        type: Date,
        required: true,
        comment: 'Time vessel berthed and operations began'
    },
    berthEnd: {
        type: Date,
        comment: 'Time vessel left berth'
    },
    dischargeCompletedAt: {
        type: Date,
        comment: 'Time cargo discharge completed'
    },
    cargoTons: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Cargo quantity in metric tons'
    },
    laytimeHoursApplied: {
        type: Number,
        min: 0,
        comment: 'Laytime hours applied for this operation'
    },
    actualDemurrageHours: {
        type: Number,
        min: 0,
        comment: 'Calculated excess hours (demurrage)'
    },
    demurrageCostUsd: {
        type: Number,
        min: 0,
        comment: 'Actual demurrage cost incurred'
    },
    detentionCostUsd: {
        type: Number,
        min: 0,
        comment: 'Actual detention cost incurred'
    },
    weatherDelayHours: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Hours lost due to weather'
    },
    recordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    notes: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED'],
        default: 'PLANNED'
    }
}, {
    timestamps: true
});

// Compound index for queries
berthEventSchema.index({ vesselId: 1, portCode: 1, arrivalTime: -1 });

// Virtual for waiting hours
berthEventSchema.virtual('waitingHours').get(function () {
    if (this.arrivalTime && this.berthStart) {
        return Math.max(0, (this.berthStart - this.arrivalTime) / (1000 * 60 * 60));
    }
    return 0;
});

// Virtual for discharge duration
berthEventSchema.virtual('dischargeDurationHours').get(function () {
    if (this.berthStart && this.dischargeCompletedAt) {
        return (this.dischargeCompletedAt - this.berthStart) / (1000 * 60 * 60);
    }
    return 0;
});

berthEventSchema.set('toJSON', { virtuals: true });
berthEventSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('BerthEvent', berthEventSchema);
