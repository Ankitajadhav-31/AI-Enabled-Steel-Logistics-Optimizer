const mongoose = require('mongoose');

const stockLotSchema = new mongoose.Schema({
    lotId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        index: true,
        comment: 'Unique lot identifier'
    },
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    arrivalAtPort: {
        type: Date,
        required: true,
        index: true,
        comment: 'Timestamp when cargo arrived at port'
    },
    tons: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Total quantity in metric tons'
    },
    usedTons: {
        type: Number,
        default: 0,
        min: 0,
        comment: 'Quantity already allocated/dispatched'
    },
    qualityGrade: {
        type: String,
        trim: true,
        comment: 'Quality grade (e.g., PCI-6, PCI-5)'
    },
    gradeCode: {
        type: String,
        trim: true,
        comment: 'Grade code for quality management'
    },
    // Coal quality properties
    ash_pct: {
        type: Number,
        comment: 'Ash content percentage'
    },
    cv_kcal_kg: {
        type: Number,
        comment: 'Calorific value in kcal/kg'
    },
    sulfur_pct: {
        type: Number,
        comment: 'Sulfur content percentage'
    },
    moisture_pct: {
        type: Number,
        comment: 'Moisture content percentage'
    },
    // Limestone quality properties
    caO_pct: {
        type: Number,
        comment: 'Calcium oxide percentage'
    },
    purity_pct: {
        type: Number,
        comment: 'Overall purity percentage'
    },
    siO2_pct: {
        type: Number,
        comment: 'Silicon dioxide percentage'
    },
    supplier: {
        type: String,
        trim: true,
        comment: 'Supplier identifier'
    },
    vesselId: {
        type: String,
        trim: true,
        comment: 'Vessel that delivered this lot'
    },
    // Import tracking fields
    sourceImportId: {
        type: String,
        index: true,
        comment: 'Reference to ExternalImport that created this record'
    },
    sourceRowId: {
        type: String,
        comment: 'Row identifier from source file/system'
    },
    externalId: {
        type: String,
        index: true,
        comment: 'External system identifier for deduplication'
    },
    status: {
        type: String,
        enum: ['AVAILABLE', 'ALLOCATED', 'DISPATCHED', 'BLOCKED'],
        default: 'AVAILABLE',
        index: true
    },
    blockReason: {
        type: String,
        trim: true,
        comment: 'Reason if status is BLOCKED'
    },
    metadata: {
        type: Map,
        of: mongoose.Schema.Types.Mixed,
        comment: 'Additional metadata (origin, quality specs, etc.)'
    }
}, {
    timestamps: true
});

// Compound indexes for efficient queries
stockLotSchema.index({ portCode: 1, status: 1, arrivalAtPort: 1 });
stockLotSchema.index({ portCode: 1, qualityGrade: 1, status: 1 });

// Virtual for available tons
stockLotSchema.virtual('availableTons').get(function () {
    return Math.max(0, this.tons - this.usedTons);
});

// Virtual for age in days
stockLotSchema.methods.getAgeDays = function (asOfDate = new Date()) {
    const ageMs = asOfDate - this.arrivalAtPort;
    return Math.floor(ageMs / (1000 * 60 * 60 * 24));
};

// Virtual for age bucket
stockLotSchema.methods.getAgeBucket = function (asOfDate = new Date()) {
    const ageDays = this.getAgeDays(asOfDate);
    if (ageDays < 7) return '<7';
    if (ageDays <= 14) return '7-14';
    if (ageDays <= 30) return '15-30';
    return '>30';
};

// Static method to get available lots for a port (FIFO order)
stockLotSchema.statics.getAvailableLotsFIFO = async function (portCode, options = {}) {
    const query = {
        portCode: portCode.toUpperCase(),
        status: 'AVAILABLE',
        $expr: { $gt: [{ $subtract: ['$tons', '$usedTons'] }, 0] }
    };

    if (options.qualityGrade) {
        query.qualityGrade = options.qualityGrade;
    }

    if (options.minAvailableTons) {
        query.$expr.$gt[0] = { $gte: [{ $subtract: ['$tons', '$usedTons'] }, options.minAvailableTons] };
    }

    return this.find(query).sort({ arrivalAtPort: 1 }); // FIFO: oldest first
};

// Static method to get available lots for a port (LIFO order)
stockLotSchema.statics.getAvailableLotsLIFO = async function (portCode, options = {}) {
    const query = {
        portCode: portCode.toUpperCase(),
        status: 'AVAILABLE',
        $expr: { $gt: [{ $subtract: ['$tons', '$usedTons'] }, 0] }
    };

    if (options.qualityGrade) {
        query.qualityGrade = options.qualityGrade;
    }

    return this.find(query).sort({ arrivalAtPort: -1 }); // LIFO: newest first
};

// Static method to get total stock at port
stockLotSchema.statics.getTotalStock = async function (portCode, includeAllocated = true) {
    const match = {
        portCode: portCode.toUpperCase()
    };

    if (!includeAllocated) {
        match.status = 'AVAILABLE';
    } else {
        match.status = { $in: ['AVAILABLE', 'ALLOCATED'] };
    }

    const result = await this.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalTons: { $sum: '$tons' },
                usedTons: { $sum: '$usedTons' },
                availableTons: { $sum: { $subtract: ['$tons', '$usedTons'] } }
            }
        }
    ]);

    return result[0] || { totalTons: 0, usedTons: 0, availableTons: 0 };
};

stockLotSchema.set('toJSON', { virtuals: true });
stockLotSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('StockLot', stockLotSchema);
