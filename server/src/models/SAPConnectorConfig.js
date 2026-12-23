const mongoose = require('mongoose');

const sapConnectorConfigSchema = new mongoose.Schema({
    connectorId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        required: true,
        enum: ['ODATA', 'RFC'],
        index: true
    },
    baseUrl: {
        type: String,
        required: true,
        trim: true,
        comment: 'SAP OData service URL or RFC gateway URL'
    },
    entitySet: {
        type: String,
        trim: true,
        comment: 'OData entity set name, e.g., "MaterialBatchSet"'
    },
    authType: {
        type: String,
        enum: ['BASIC', 'OAUTH2', 'API_KEY'],
        default: 'BASIC'
    },
    credentialsRefId: {
        type: String,
        trim: true,
        comment: 'Reference to secure credential store (vault/secrets manager)'
    },
    credentials: {
        username: String,
        password: String,
        apiKey: String,
        clientId: String,
        clientSecret: String,
        tokenUrl: String
    },
    mappingProfileId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MappingProfile',
        required: true
    },
    scheduleCron: {
        type: String,
        trim: true,
        comment: 'Cron expression for scheduled pulls, e.g., "0 2 * * *" for daily at 2 AM'
    },
    enabled: {
        type: Boolean,
        default: true,
        index: true
    },
    lastSuccessAt: {
        type: Date,
        index: true
    },
    lastFailureAt: {
        type: Date
    },
    lastError: {
        type: String,
        trim: true
    },
    pullConfig: {
        incrementalField: {
            type: String,
            comment: 'Field to use for incremental pulls, e.g., "modifiedAt"'
        },
        batchSize: {
            type: Number,
            default: 1000,
            min: 1
        },
        timeout: {
            type: Number,
            default: 30000,
            comment: 'Request timeout in milliseconds'
        },
        filters: {
            type: Map,
            of: mongoose.Schema.Types.Mixed,
            comment: 'Additional OData filters'
        }
    },
    successCount: {
        type: Number,
        default: 0,
        min: 0
    },
    failureCount: {
        type: Number,
        default: 0,
        min: 0
    },
    notes: {
        type: String,
        trim: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

// Indexes
sapConnectorConfigSchema.index({ enabled: 1, scheduleCron: 1 });
sapConnectorConfigSchema.index({ type: 1, enabled: 1 });

// Virtual for success rate
sapConnectorConfigSchema.virtual('successRate').get(function () {
    const total = this.successCount + this.failureCount;
    if (total === 0) return 0;
    return ((this.successCount / total) * 100).toFixed(2);
});

// Method to update last run
sapConnectorConfigSchema.methods.updateLastRun = function (success, error = null) {
    if (success) {
        this.lastSuccessAt = new Date();
        this.successCount += 1;
        this.lastError = null;
    } else {
        this.lastFailureAt = new Date();
        this.failureCount += 1;
        this.lastError = error;
    }
    return this.save();
};

// Method to get credentials (decrypt if needed)
sapConnectorConfigSchema.methods.getCredentials = function () {
    // TODO: Implement decryption if credentials are encrypted
    // For now, return as-is (dev only)
    return this.credentials;
};

// Method to test connection
sapConnectorConfigSchema.methods.testConnection = async function () {
    // Placeholder for connection test
    // Will be implemented in sapConnector service
    return {
        success: true,
        message: 'Connection test not yet implemented'
    };
};

// Static method to get scheduled connectors
sapConnectorConfigSchema.statics.getScheduledConnectors = async function () {
    return this.find({
        enabled: true,
        scheduleCron: { $exists: true, $ne: null }
    }).populate('mappingProfileId');
};

// Static method to get active connectors by type
sapConnectorConfigSchema.statics.getByType = async function (type, enabledOnly = true) {
    const query = { type };
    if (enabledOnly) query.enabled = true;

    return this.find(query).populate('mappingProfileId');
};

sapConnectorConfigSchema.set('toJSON', { virtuals: true });
sapConnectorConfigSchema.set('toObject', { virtuals: true });

// Don't expose credentials in JSON
sapConnectorConfigSchema.methods.toJSON = function () {
    const obj = this.toObject();
    if (obj.credentials) {
        obj.credentials = {
            configured: true,
            authType: this.authType
        };
    }
    if (obj.pullConfig && obj.pullConfig.filters instanceof Map) {
        obj.pullConfig.filters = Object.fromEntries(obj.pullConfig.filters);
    }
    return obj;
};

module.exports = mongoose.model('SAPConnectorConfig', sapConnectorConfigSchema);
