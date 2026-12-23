const mongoose = require('mongoose');

const aiPredictionLogSchema = new mongoose.Schema({
    predictionId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    predictionType: {
        type: String,
        required: true,
        enum: ['delay', 'demurrage', 'batch'],
        index: true
    },
    input: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    output: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    modelVersion: {
        type: String,
        index: true
    },
    vesselId: {
        type: String,
        index: true
    },
    voyageNo: {
        type: String,
        index: true
    },
    dischargePort: {
        type: String,
        index: true
    },
    requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    requestSource: {
        type: String,
        enum: ['api', 'planner_ui', 'optimizer', 'scheduled'],
        default: 'api'
    },
    responseTimeMs: {
        type: Number
    },
    fromCache: {
        type: Boolean,
        default: false
    },
    actualValue: {
        type: Number,
        comment: 'Actual value for backtesting (filled later)'
    },
    predictionError: {
        type: Number,
        comment: 'Difference between predicted and actual'
    }
}, {
    timestamps: true
});

// Indexes for analytics
aiPredictionLogSchema.index({ createdAt: -1 });
aiPredictionLogSchema.index({ predictionType: 1, createdAt: -1 });
aiPredictionLogSchema.index({ dischargePort: 1, createdAt: -1 });

// Static method to log prediction
aiPredictionLogSchema.statics.logPrediction = async function (data) {
    const predictionId = `PRED-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    return this.create({
        predictionId,
        ...data
    });
};

// Static method to get prediction accuracy
aiPredictionLogSchema.statics.getAccuracyMetrics = async function (filters = {}) {
    const match = {
        actualValue: { $exists: true, $ne: null }
    };

    if (filters.predictionType) match.predictionType = filters.predictionType;
    if (filters.modelVersion) match.modelVersion = filters.modelVersion;
    if (filters.startDate) match.createdAt = { $gte: new Date(filters.startDate) };

    return this.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$predictionType',
                count: { $sum: 1 },
                avgError: { $avg: { $abs: '$predictionError' } },
                maxError: { $max: { $abs: '$predictionError' } },
                minError: { $min: { $abs: '$predictionError' } }
            }
        }
    ]);
};

module.exports = mongoose.model('AiPredictionLog', aiPredictionLogSchema);
