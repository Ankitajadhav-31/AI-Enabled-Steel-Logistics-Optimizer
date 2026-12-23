/**
 * ExecutionRecord Model
 * Stores actual execution events from various sources
 */

const mongoose = require('mongoose');

const executionRecordSchema = new mongoose.Schema({
    recordId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    source: {
        type: String,
        enum: ['PORT_OPS', 'RAIL_OPS', 'VSL_TALLY', 'AUTOMATED'],
        required: true
    },
    timestamp: {
        type: Date,
        required: true,
        default: Date.now
    },
    vesselId: {
        type: String,
        index: true
    },
    voyageNo: {
        type: String,
        index: true
    },
    portCode: {
        type: String,
        index: true
    },
    eventType: {
        type: String,
        enum: ['ARRIVAL', 'BERTH', 'START_DISCHARGE', 'END_DISCHARGE', 'DEPARTURE', 'RAIL_LOAD', 'RAIL_UNLOAD'],
        required: true
    },
    eventAt: {
        type: Date,
        required: true,
        index: true
    },
    measuredTons: {
        type: Number
    },
    referenceDocs: [{
        type: String
    }],
    raw: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

// Compound indexes for efficient queries
executionRecordSchema.index({ vesselId: 1, voyageNo: 1, eventType: 1 });
executionRecordSchema.index({ portCode: 1, eventAt: 1 });
executionRecordSchema.index({ source: 1, timestamp: -1 });

// Static methods
executionRecordSchema.statics.findByVessel = function (vesselId, voyageNo = null) {
    const query = { vesselId };
    if (voyageNo) query.voyageNo = voyageNo;
    return this.find(query).sort({ eventAt: 1 });
};

executionRecordSchema.statics.findByPort = function (portCode, startDate, endDate) {
    return this.find({
        portCode,
        eventAt: {
            $gte: new Date(startDate),
            $lte: new Date(endDate)
        }
    }).sort({ eventAt: 1 });
};

executionRecordSchema.statics.findInWindow = function (vesselId, etaDate, windowHours = 48) {
    const eta = new Date(etaDate);
    const startWindow = new Date(eta.getTime() - windowHours * 60 * 60 * 1000);
    const endWindow = new Date(eta.getTime() + windowHours * 60 * 60 * 1000);

    return this.find({
        vesselId,
        eventAt: {
            $gte: startWindow,
            $lte: endWindow
        }
    }).sort({ eventAt: 1 });
};

module.exports = mongoose.model('ExecutionRecord', executionRecordSchema);
