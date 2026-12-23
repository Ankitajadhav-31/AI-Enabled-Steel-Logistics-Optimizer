const mongoose = require('mongoose');

const mappingProfileSchema = new mongoose.Schema({
    profileId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    name: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    sourceType: {
        type: String,
        required: true,
        enum: ['CSV', 'XLSX', 'SAP_ODATA', 'SAP_RFC'],
        index: true
    },
    targetModel: {
        type: String,
        required: true,
        enum: ['Shipment', 'StockLot', 'VesselVoyage', 'Parcel'],
        index: true
    },
    columnMap: {
        type: Map,
        of: String,
        required: true,
        comment: 'Maps source column names to target model fields, e.g., {"Supplier Code": "supplierCode"}'
    },
    transforms: {
        type: Map,
        of: mongoose.Schema.Types.Mixed,
        comment: 'Field transformations, e.g., date formats, unit conversions'
    },
    validationRules: {
        type: Map,
        of: mongoose.Schema.Types.Mixed,
        comment: 'Validation rules for each field'
    },
    dedupeStrategy: {
        type: String,
        enum: ['SKIP', 'UPDATE', 'ERROR'],
        default: 'SKIP',
        comment: 'How to handle duplicate records'
    },
    dedupeFields: {
        type: [String],
        default: [],
        comment: 'Fields to use for deduplication check'
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    active: {
        type: Boolean,
        default: true,
        index: true
    },
    notes: {
        type: String,
        trim: true
    },
    sampleData: {
        type: mongoose.Schema.Types.Mixed,
        comment: 'Sample rows for testing'
    },
    usageCount: {
        type: Number,
        default: 0,
        min: 0
    },
    lastUsedAt: {
        type: Date
    }
}, {
    timestamps: true
});

// Indexes
mappingProfileSchema.index({ targetModel: 1, active: 1 });
mappingProfileSchema.index({ createdBy: 1, active: 1 });

// Method to increment usage
mappingProfileSchema.methods.incrementUsage = function () {
    this.usageCount += 1;
    this.lastUsedAt = new Date();
    return this.save();
};

// Method to validate mapping
mappingProfileSchema.methods.validateMapping = function (row) {
    const errors = [];

    // Check required fields
    for (const [field, rules] of this.validationRules) {
        if (rules.required && !row[field]) {
            errors.push({
                field,
                code: 'REQUIRED',
                message: `Field ${field} is required`
            });
        }

        // Type validation
        if (row[field] !== undefined && row[field] !== null) {
            if (rules.type === 'number' && isNaN(Number(row[field]))) {
                errors.push({
                    field,
                    code: 'INVALID_TYPE',
                    message: `Field ${field} must be a number`
                });
            }

            // Min/Max validation
            if (rules.min !== undefined && Number(row[field]) < rules.min) {
                errors.push({
                    field,
                    code: 'MIN_VALUE',
                    message: `Field ${field} must be >= ${rules.min}`
                });
            }

            if (rules.max !== undefined && Number(row[field]) > rules.max) {
                errors.push({
                    field,
                    code: 'MAX_VALUE',
                    message: `Field ${field} must be <= ${rules.max}`
                });
            }

            // Enum validation
            if (rules.enum && rules.enum.length > 0 && !rules.enum.includes(row[field])) {
                errors.push({
                    field,
                    code: 'INVALID_ENUM',
                    message: `Field ${field} must be one of: ${rules.enum.join(', ')}`
                });
            }

            // Pattern validation
            if (rules.pattern) {
                const regex = new RegExp(rules.pattern);
                if (!regex.test(row[field])) {
                    errors.push({
                        field,
                        code: 'INVALID_PATTERN',
                        message: `Field ${field} does not match required pattern`
                    });
                }
            }
        }
    }

    return errors;
};

// Static method to get profiles by target model
mappingProfileSchema.statics.getByTargetModel = async function (targetModel, activeOnly = true) {
    const query = { targetModel };
    if (activeOnly) query.active = true;

    return this.find(query).sort({ usageCount: -1, name: 1 });
};

// Convert Map to Object for JSON
mappingProfileSchema.methods.toJSON = function () {
    const obj = this.toObject();
    if (obj.columnMap instanceof Map) {
        obj.columnMap = Object.fromEntries(obj.columnMap);
    }
    if (obj.transforms instanceof Map) {
        obj.transforms = Object.fromEntries(obj.transforms);
    }
    if (obj.validationRules instanceof Map) {
        obj.validationRules = Object.fromEntries(obj.validationRules);
    }
    return obj;
};

module.exports = mongoose.model('MappingProfile', mappingProfileSchema);
