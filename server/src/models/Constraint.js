const mongoose = require('mongoose');

const constraintSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  version: {
    type: Number,
    default: 1
  },
  isActive: {
    type: Boolean,
    default: true
  },
  portCapacity: [{
    port: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Port'
    },
    maxCapacity: Number, // percentage
    dynamicAdjustment: {
      type: Boolean,
      default: false
    }
  }],
  railRakes: {
    availablePerDay: {
      type: Number,
      default: 20
    },
    maxPerPlant: {
      type: Number,
      default: 5
    },
    turnaroundTime: {
      type: Number,
      default: 72
    }, // hours
    bookingEnabled: {
      type: Boolean,
      default: true
    }
  },
  vesselConstraints: {
    maxPortCalls: {
      type: Number,
      default: 3
    },
    minParcelSize: {
      type: Number,
      default: 15000
    }, // MT
    laycanBuffer: {
      type: Number,
      default: 3
    } // days
  },
  sequentialRules: {
    enforceHaldiaSecond: {
      type: Boolean,
      default: true
    },
    customRules: [String]
  },
  qualityConstraints: {
    coal: {
      minGCV: {
        type: Number,
        default: 6500
      },
      maxAsh: {
        type: Number,
        default: 18
      },
      maxSulfur: {
        type: Number,
        default: 0.8
      }
    },
    limestone: {
      minCaCO3: {
        type: Number,
        default: 90
      },
      maxSiO2: {
        type: Number,
        default: 5
      }
    }
  },
  plantCapacity: [{
    plant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Plant'
    },
    maxCapacity: Number, // MT
    lowStockThreshold: Number // percentage
  }],
  costOptimization: {
    minimizeTotalCost: {
      type: Boolean,
      default: true
    },
    prioritizeDemurrage: {
      type: Boolean,
      default: true
    },
    weights: {
      oceanFreight: {
        type: Number,
        default: 40
      },
      portCharges: {
        type: Number,
        default: 15
      },
      railFreight: {
        type: Number,
        default: 35
      },
      demurrage: {
        type: Number,
        default: 10
      }
    }
  },
  seasonalConstraints: {
    monsoon: {
      dischargeDelayFactor: {
        type: Number,
        default: 1.5
      },
      bufferStockRequirement: {
        type: Number,
        default: 20
      } // percentage
    },
    peakProduction: {
      consumptionFactor: {
        type: Number,
        default: 1.2
      },
      priorityThreshold: {
        type: Number,
        default: 40
      } // percentage
    }
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Constraint', constraintSchema);
