/**
 * DisputeRecord Model
 * Tracks disputes for reconciliation matches
 */

const mongoose = require('mongoose');

const disputeRecordSchema = new mongoose.Schema({
    disputeId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    matchId: {
        type: String,
        required: true,
        index: true
    },
    invoiceId: String,
    type: {
        type: String,
        enum: ['DEMURRAGE', 'TONNAGE', 'TIMING', 'RATE', 'OTHER'],
        required: true
    },
    status: {
        type: String,
        enum: ['OPEN', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED', 'REJECTED'],
        default: 'OPEN',
        index: true
    },
    raisedBy: String,
    raisedAt: { type: Date, default: Date.now },
    assignedTo: String,
    claimedAmount: Number,
    disputedAmount: Number,
    acceptedAmount: Number,
    reason: String,
    evidenceFiles: [String],
    comments: [{
        user: String,
        comment: String,
        timestamp: { type: Date, default: Date.now }
    }],
    resolution: String,
    resolvedBy: String,
    resolvedAt: Date
}, {
    timestamps: true
});

disputeRecordSchema.index({ status: 1, raisedAt: -1 });

module.exports = mongoose.model('DisputeRecord', disputeRecordSchema);
