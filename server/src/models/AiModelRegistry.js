const mongoose = require('mongoose');

const aiModelRegistrySchema = new mongoose.Schema({
    modelName: {
        type: String,
        required: true,
        index: true
    },
    version: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    modelType: {
        type: String,
        required: true,
        enum: ['delay', 'demurrage'],
        index: true
    },
    trainingDate: {
        type: Date,
        default: Date.now,
        index: true
    },
    metrics: {
        mae: Number,
        rmse: Number,
        r2: Number
    },
    trainingDataHash: {
        type: String
    },
    trainingDataSize: {
        type: Number
    },
    features: [{
        type: String
    }],
    featureImportance: [{
        feature: String,
        importance: Number
    }],
    modelPath: {
        type: String,
        required: true
    },
    preprocessorPath: {
        type: String
    },
    status: {
        type: String,
        enum: ['active', 'archived', 'failed'],
        default: 'active',
        index: true
    },
    notes: {
        type: String
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// Index for finding latest active model
aiModelRegistrySchema.index({ modelType: 1, status: 1, trainingDate: -1 });

// Static method to get latest active model
aiModelRegistrySchema.statics.getLatestModel = async function (modelType) {
    return this.findOne({
        modelType,
        status: 'active'
    }).sort({ trainingDate: -1 });
};

// Static method to archive old models
aiModelRegistrySchema.statics.archiveOldModels = async function (modelType, keepCount = 3) {
    const models = await this.find({
        modelType,
        status: 'active'
    }).sort({ trainingDate: -1 });

    if (models.length > keepCount) {
        const toArchive = models.slice(keepCount);
        for (const model of toArchive) {
            model.status = 'archived';
            await model.save();
        }
        return toArchive.length;
    }
    return 0;
};

module.exports = mongoose.model('AiModelRegistry', aiModelRegistrySchema);
