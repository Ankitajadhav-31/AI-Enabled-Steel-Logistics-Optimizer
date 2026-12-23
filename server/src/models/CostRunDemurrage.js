const mongoose = require('mongoose');

const costRunDemurrageSchema = new mongoose.Schema({
    planId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plan',
        index: true
    },
    vesselId: {
        type: String,
        trim: true,
        index: true
    },
    legIndex: {
        type: Number,
        comment: 'Index of leg in plan if applicable'
    },
    inputs: {
        portCode: {
            type: String,
            required: true,
            uppercase: true
        },
        arrival: {
            type: Date,
            required: true
        },
        berthStart: {
            type: Date,
            required: true
        },
        cargoTons: {
            type: Number,
            required: true,
            min: 0
        },
        laytimeHours: {
            type: Number,
            min: 0
        },
        demurrageRateUsdPerDay: {
            type: Number,
            min: 0
        },
        dischargeRateTpd: {
            type: Number,
            min: 0
        },
        useDate: {
            type: Date,
            default: Date.now
        },
        includeWeatherDowntime: {
            type: Boolean,
            default: false
        }
    },
    outputs: {
        waitingHours: {
            type: Number,
            min: 0
        },
        unloadingHours: {
            type: Number,
            min: 0
        },
        weatherDelayHours: {
            type: Number,
            default: 0,
            min: 0
        },
        totalHours: {
            type: Number,
            min: 0
        },
        laytimeHours: {
            type: Number,
            min: 0
        },
        excessHours: {
            type: Number,
            min: 0
        },
        demurrageDays: {
            type: Number,
            min: 0
        },
        demurrageUsd: {
            type: Number,
            min: 0
        },
        demurrageInr: {
            type: Number,
            min: 0
        },
        detentionDays: {
            type: Number,
            default: 0,
            min: 0
        },
        detentionUsd: {
            type: Number,
            default: 0,
            min: 0
        },
        totalCostUsd: {
            type: Number,
            min: 0
        },
        totalCostInr: {
            type: Number,
            min: 0
        },
        details: {
            type: String
        },
        warnings: [{
            type: String
        }]
    },
    aiPredictionUsed: {
        type: Boolean,
        default: false
    },
    aiPrediction: {
        probDelay: {
            type: Number,
            min: 0,
            max: 1
        },
        expectedHours: {
            type: Number,
            min: 0
        },
        reasonScores: {
            type: Map,
            of: Number
        },
        aiImpactUsd: {
            type: Number,
            comment: 'Delta cost due to AI prediction'
        }
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    scenario: {
        type: String,
        comment: 'Scenario name for what-if analysis'
    },
    status: {
        type: String,
        enum: ['ESTIMATE', 'ACTUAL', 'DISPUTED', 'APPROVED'],
        default: 'ESTIMATE'
    }
}, {
    timestamps: true
});

// Indexes for efficient queries
costRunDemurrageSchema.index({ planId: 1, createdAt: -1 });
costRunDemurrageSchema.index({ vesselId: 1, 'inputs.portCode': 1 });
costRunDemurrageSchema.index({ createdBy: 1, createdAt: -1 });

module.exports = mongoose.model('CostRunDemurrage', costRunDemurrageSchema);
