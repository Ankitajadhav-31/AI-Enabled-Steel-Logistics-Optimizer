const mongoose = require('mongoose');

const stockAgingSnapshotSchema = new mongoose.Schema({
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    date: {
        type: Date,
        required: true,
        index: true,
        comment: 'Snapshot date'
    },
    totalTons: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Total stock at port on this date'
    },
    availableTons: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Available (not allocated) stock'
    },
    ageBuckets: {
        '<7': {
            type: Number,
            default: 0,
            min: 0,
            comment: 'Stock less than 7 days old'
        },
        '7-14': {
            type: Number,
            default: 0,
            min: 0,
            comment: 'Stock 7-14 days old'
        },
        '15-30': {
            type: Number,
            default: 0,
            min: 0,
            comment: 'Stock 15-30 days old'
        },
        '>30': {
            type: Number,
            default: 0,
            min: 0,
            comment: 'Stock over 30 days old'
        }
    },
    lotCount: {
        type: Number,
        default: 0,
        comment: 'Number of lots in stock'
    },
    averageAgeDays: {
        type: Number,
        default: 0,
        comment: 'Weighted average age of stock'
    },
    oldestLotDays: {
        type: Number,
        default: 0,
        comment: 'Age of oldest lot in days'
    },
    qualityBreakdown: {
        type: Map,
        of: Number,
        comment: 'Stock quantity by quality grade'
    },
    generatedBy: {
        type: String,
        enum: ['MANUAL', 'SCHEDULED', 'API'],
        default: 'API'
    }
}, {
    timestamps: true
});

// Compound index for efficient queries
stockAgingSnapshotSchema.index({ portCode: 1, date: -1 });

// Static method to get latest snapshot for a port
stockAgingSnapshotSchema.statics.getLatestSnapshot = async function (portCode) {
    return this.findOne({
        portCode: portCode.toUpperCase()
    }).sort({ date: -1 });
};

// Static method to get snapshots in date range
stockAgingSnapshotSchema.statics.getSnapshotsInRange = async function (portCode, startDate, endDate) {
    return this.find({
        portCode: portCode.toUpperCase(),
        date: {
            $gte: startDate,
            $lte: endDate
        }
    }).sort({ date: 1 });
};

module.exports = mongoose.model('StockAgingSnapshot', stockAgingSnapshotSchema);
