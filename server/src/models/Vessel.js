const mongoose = require('mongoose');

const vesselSchema = new mongoose.Schema({
  vesselName: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  vesselCode: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    index: true
  },
  imo: {
    type: String,
    unique: true,
    sparse: true
  },
  cargo: {
    type: {
      type: String,
      enum: ['coking-coal', 'limestone'],
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 0
    },
    origin: String,
    supplier: String
  },
  quality: {
    gcv: Number, // kcal/kg (for coal)
    ash: Number, // percentage
    sulfur: Number, // percentage
    moisture: Number, // percentage
    caco3: Number, // percentage (for limestone)
    mgo: Number, // percentage (for limestone)
    sio2: Number // percentage (for limestone)
  },
  laycan: {
    start: {
      type: Date,
      required: true
    },
    end: {
      type: Date,
      required: true
    }
  },
  eta: Date,
  ata: Date, // Actual Time of Arrival
  status: {
    type: String,
    enum: ['scheduled', 'in-transit', 'arrived', 'discharging', 'completed', 'delayed'],
    default: 'scheduled',
    index: true
  },
  currentLocation: {
    latitude: Number,
    longitude: Number,
    lastUpdated: Date
  },
  portAssignments: [{
    port: {
      type: mongoose.Schema.Types.Mixed, // Allow both ObjectId and String
      ref: 'Port'
    },
    quantity: Number,
    sequence: Number,
    estimatedDischargeTime: Number, // hours
    actualDischargeTime: Number, // hours
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed'],
      default: 'pending'
    }
  }],
  plantAllocations: [{
    plant: {
      type: mongoose.Schema.Types.Mixed, // Allow both ObjectId and String
      ref: 'Plant'
    },
    quantity: Number,
    railRakes: Number,
    estimatedDeliveryDate: Date
  }],
  costs: {
    oceanFreight: { type: Number, default: 0 }, // Overall ocean freight (for backward compatibility)
    oceanFreightByPort: {
      type: Map,
      of: Number,
      default: {}
    }, // Port-specific ocean freight rates ($/ton): { "Paradip": 15, "Vizag": 17, "Haldia": 20 }
    portCharges: { type: Number, default: 0 },
    demurrage: { type: Number, default: 0 },
    railFreight: { type: Number, default: 0 },
    totalCost: { type: Number, default: 0 }
  },
  vesselType: {
    type: String,
    enum: ['Panamax', 'Capesize', 'Supramax', 'Handymax', 'Other'],
    default: 'Panamax'
  }, // Vessel size affects ocean freight
  charterRate: {
    type: Number,
    default: 0
  }, // Daily charter rate ($/day)
  demurrageRisk: {
    level: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low'
    },
    estimatedCharges: { type: Number, default: 0 },
    daysAtRisk: { type: Number, default: 0 }
  },
  createdBy: {
    type: mongoose.Schema.Types.Mixed, // Allow both ObjectId and String
    ref: 'User'
  }
}, {
  timestamps: true,
  strict: false // Allow additional fields not defined in schema
});

// Indexes
vesselSchema.index({ status: 1, eta: 1 });
vesselSchema.index({ 'cargo.type': 1 });

// Virtual for days until ETA
vesselSchema.virtual('daysUntilETA').get(function () {
  if (!this.eta) return null;
  const diff = this.eta - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

// Method to calculate total cost
vesselSchema.methods.calculateTotalCost = function () {
  this.costs.totalCost =
    (this.costs.oceanFreight || 0) +
    (this.costs.portCharges || 0) +
    (this.costs.demurrage || 0) +
    (this.costs.railFreight || 0);
  return this.costs.totalCost;
};

module.exports = mongoose.model('Vessel', vesselSchema);
