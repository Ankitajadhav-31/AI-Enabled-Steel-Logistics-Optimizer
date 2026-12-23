/**
 * DemurrageInvoice Model
 * Tracks demurrage invoices from ports/vessels
 */

const mongoose = require('mongoose');

const demurrageInvoiceSchema = new mongoose.Schema({
    invoiceId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    supplier: {
        type: String,
        required: true
    },
    vesselId: {
        type: String,
        index: true
    },
    portCode: {
        type: String,
        index: true
    },
    periodStart: Date,
    periodEnd: Date,
    claimedInr: {
        type: Number,
        required: true
    },
    acceptedInr: Number,
    status: {
        type: String,
        enum: ['CLAIMED', 'UNDER_REVIEW', 'ACCEPTED', 'DISPUTED', 'REJECTED', 'PAID'],
        default: 'CLAIMED',
        index: true
    },
    evidenceFiles: [String],
    disputeId: String,
    matchId: String,
    reviewedBy: String,
    reviewedAt: Date,
    notes: String
}, {
    timestamps: true
});

demurrageInvoiceSchema.index({ vesselId: 1, portCode: 1 });
demurrageInvoiceSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('DemurrageInvoice', demurrageInvoiceSchema);
