const mongoose = require('mongoose');

const externalImportSchema = new mongoose.Schema({
    importId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    sourceType: {
        type: String,
        required: true,
        enum: ['CSV', 'XLSX', 'SAP_ODATA', 'SAP_RFC'],
        index: true
    },
    sourceName: {
        type: String,
        required: true,
        trim: true,
        comment: 'Original filename or SAP entity name'
    },
    uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    uploadTimestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    fileName: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        required: true,
        enum: ['UPLOADED', 'VALIDATED', 'APPLIED', 'FAILED', 'PARTIAL'],
        default: 'UPLOADED',
        index: true
    },
    rowCount: {
        type: Number,
        default: 0,
        min: 0
    },
    acceptedCount: {
        type: Number,
        default: 0,
        min: 0
    },
    rejectedCount: {
        type: Number,
        default: 0,
        min: 0
    },
    errors: [{
        row: Number,
        code: String,
        message: String,
        field: String,
        value: mongoose.Schema.Types.Mixed
    }],
    mappingProfileId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MappingProfile',
        required: true,
        index: true
    },
    dedupeKey: {
        type: String,
        trim: true,
        comment: 'Field(s) used for deduplication, e.g., "shipmentRef" or "lotId"'
    },
    targetModel: {
        type: String,
        enum: ['Shipment', 'StockLot', 'VesselVoyage', 'Parcel'],
        index: true
    },
    createdDocuments: [{
        documentId: mongoose.Schema.Types.ObjectId,
        sourceRowId: String,
        model: String
    }],
    fileMetadata: {
        size: Number,
        mimeType: String,
        encoding: String,
        originalPath: String
    },
    processingTime: {
        type: Number,
        comment: 'Processing time in milliseconds'
    },
    notes: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

// Indexes
externalImportSchema.index({ uploadedBy: 1, uploadTimestamp: -1 });
externalImportSchema.index({ status: 1, uploadTimestamp: -1 });
externalImportSchema.index({ mappingProfileId: 1, status: 1 });

// Virtual for success rate
externalImportSchema.virtual('successRate').get(function () {
    if (this.rowCount === 0) return 0;
    return ((this.acceptedCount / this.rowCount) * 100).toFixed(2);
});

// Method to add error
externalImportSchema.methods.addError = function (row, code, message, field, value) {
    this.errors.push({ row, code, message, field, value });
    this.rejectedCount = this.errors.length;
};

// Method to update status
externalImportSchema.methods.updateStatus = function (status, additionalData = {}) {
    this.status = status;
    Object.assign(this, additionalData);
    return this.save();
};

// Static method to get recent imports
externalImportSchema.statics.getRecentImports = async function (userId, limit = 30) {
    return this.find({ uploadedBy: userId })
        .sort({ uploadTimestamp: -1 })
        .limit(limit)
        .populate('mappingProfileId', 'name targetModel')
        .lean();
};

// Static method to get import statistics
externalImportSchema.statics.getStatistics = async function (filters = {}) {
    const match = {};
    if (filters.userId) match.uploadedBy = filters.userId;
    if (filters.startDate) match.uploadTimestamp = { $gte: new Date(filters.startDate) };
    if (filters.status) match.status = filters.status;

    return this.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
                totalRows: { $sum: '$rowCount' },
                totalAccepted: { $sum: '$acceptedCount' },
                totalRejected: { $sum: '$rejectedCount' },
                avgProcessingTime: { $avg: '$processingTime' }
            }
        }
    ]);
};

externalImportSchema.set('toJSON', { virtuals: true });
externalImportSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('ExternalImport', externalImportSchema);
