const mongoose = require('mongoose');

const portSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    index: true
  },
  location: {
    state: {
      type: String,
      required: true
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  capacity: {
    coal: {
      type: Number,
      required: true,
      min: 0
    },
    limestone: {
      type: Number,
      required: true,
      min: 0
    }
  },
  berths: {
    coal: {
      type: Number,
      required: true,
      min: 0
    },
    limestone: {
      type: Number,
      required: true,
      min: 0
    },
    available: {
      type: Number,
      default: 0
    }
  },
  dischargingRate: {
    coal: Number, // MT/day
    limestone: Number // MT/day
  },
  charges: {
    portCharges: Number, // ₹/MT
    unloadingCost: Number, // ₹/MT - Cost to unload cargo from vessel
    storageCost: Number, // ₹/MT/day - Daily storage cost in port yard
    demurrageRate: Number, // $/day - Vessel demurrage charges
    wharfageCharges: Number, // ₹/MT - Wharfage fees
    documentationFees: Number // ₹ per shipment
  },
  oceanFreightDifferential: {
    baseRate: { type: Number, default: 15 }, // Base ocean freight rate ($/MT)
    vesselTypeMultiplier: {
      Panamax: { type: Number, default: 1.0 },
      Capesize: { type: Number, default: 0.85 }, // Larger vessels = lower per ton cost
      Supramax: { type: Number, default: 1.1 },
      Handymax: { type: Number, default: 1.15 }
    },
    distanceFromLoadPort: Number, // Nautical miles (affects fuel cost)
    fuelCostFactor: { type: Number, default: 1.0 }, // Multiplier based on current fuel prices
    portAccessibility: {
      type: String,
      enum: ['easy', 'moderate', 'difficult'],
      default: 'moderate'
    }, // Affects navigation costs
    tideRestrictions: { type: Boolean, default: false }, // Adds waiting time cost
    draftLimitation: Number // meters - shallow draft = higher cost
  },
  railConnectivity: {
    type: String,
    enum: ['excellent', 'good', 'average', 'poor'],
    default: 'good'
  },
  currentStatus: {
    occupancy: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    congestion: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    avgWaitTime: {
      type: Number,
      default: 0
    },
    vesselsAtPort: {
      type: Number,
      default: 0
    },
    railRakesAvailable: {
      type: Number,
      default: 0
    }
  },
  distanceToPlants: [{
    plant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Plant'
    },
    distance: Number, // km
    railFreightRate: Number // ₹/MT
  }],
  weatherConditions: {
    condition: String,
    impactLevel: {
      type: String,
      enum: ['none', 'low', 'medium', 'high'],
      default: 'none'
    },
    lastUpdated: Date
  },
  specialRules: [String],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Method to update current status
portSchema.methods.updateStatus = function (statusUpdate) {
  Object.assign(this.currentStatus, statusUpdate);
  return this.save();
};

// Method to check if port has capacity
portSchema.methods.hasCapacity = function (cargoType, quantity) {
  const currentCapacity = this.capacity[cargoType];
  const currentOccupancy = (this.currentStatus.occupancy / 100) * currentCapacity;
  return (currentCapacity - currentOccupancy) >= quantity;
};

module.exports = mongoose.model('Port', portSchema);
