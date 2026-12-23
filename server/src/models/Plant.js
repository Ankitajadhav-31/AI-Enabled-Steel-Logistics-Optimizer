const mongoose = require('mongoose');

const plantSchema = new mongoose.Schema({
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
  // Fields required by optimization service
  minStock: {
    type: Number,
    default: 0
  },
  maxStock: {
    type: Number,
    default: 0
  },
  dailyConsumption: {
    type: Number,
    default: 3000
  },
  distanceFromPorts: {
    type: Map,
    of: Number,
    default: {}
  },
  location: {
    state: {
      type: String,
      required: true
    },
    city: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  capacity: {
    steelProduction: {
      type: Number,
      required: true
    }, // MTPA
    coalStorage: {
      type: Number,
      required: true
    }, // MT
    limestoneStorage: {
      type: Number,
      required: true
    } // MT
  },
  currentStock: {
    coal: {
      quantity: {
        type: Number,
        default: 0
      },
      lastUpdated: {
        type: Date,
        default: Date.now
      },
      daysOfStock: {
        type: Number,
        default: 0
      }
    },
    limestone: {
      quantity: {
        type: Number,
        default: 0
      },
      lastUpdated: {
        type: Date,
        default: Date.now
      },
      daysOfStock: {
        type: Number,
        default: 0
      }
    }
  },
  consumption: {
    coal: {
      type: Number,
      required: true
    }, // MT/day
    limestone: {
      type: Number,
      required: true
    } // MT/day
  },
  production: {
    target: Number, // MTPA
    current: Number, // MTPA
    efficiency: Number // percentage
  },
  qualityRequirements: {
    coal: {
      minGCV: Number, // kcal/kg
      maxAsh: Number, // percentage
      maxSulfur: Number // percentage
    },
    limestone: {
      minCaCO3: Number, // percentage
      maxSiO2: Number, // percentage
      maxMgO: Number // percentage
    }
  },
  thresholds: {
    minCoalStock: Number, // MT
    minLimestoneStock: Number, // MT
    criticalLevel: Number // percentage
  },
  railConnections: [{
    port: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Port'
    },
    distance: Number, // km
    avgTransitTime: Number, // hours
    freightRate: Number // ₹/MT
  }],
  status: {
    type: String,
    enum: ['operational', 'maintenance', 'shutdown'],
    default: 'operational'
  },
  alerts: [{
    type: String,
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical']
    },
    message: String,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Method to update stock
plantSchema.methods.updateStock = function (material, quantity) {
  this.currentStock[material].quantity = quantity;
  this.currentStock[material].lastUpdated = new Date();
  this.currentStock[material].daysOfStock = quantity / this.consumption[material];
  return this.save();
};

// Method to check if stock is critical
plantSchema.methods.isStockCritical = function (material) {
  const stock = this.currentStock[material].quantity;
  const minStock = this.thresholds[`min${material.charAt(0).toUpperCase() + material.slice(1)}Stock`];
  return stock < minStock;
};

// Method to calculate days of stock
plantSchema.methods.calculateDaysOfStock = function (material) {
  const stock = this.currentStock[material].quantity;
  const consumption = this.consumption[material];
  return consumption > 0 ? Math.floor(stock / consumption) : 0;
};

module.exports = mongoose.model('Plant', plantSchema);
