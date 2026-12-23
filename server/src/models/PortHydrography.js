const mongoose = require('mongoose');

const portHydrographySchema = new mongoose.Schema({
    portCode: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true,
        index: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    country: {
        type: String,
        required: true,
        uppercase: true,
        trim: true
    },
    maxDraughtM: {
        type: Number,
        required: true,
        min: 0,
        comment: 'Maximum draught in meters'
    },
    category: {
        type: String,
        enum: ['DEEP_WATER', 'SHALLOW_TIDAL', 'MEDIUM_DRAFT'],
        required: true,
        comment: 'Port category based on depth capabilities'
    },
    tidalRange: {
        type: Number,
        min: 0,
        comment: 'Tidal range in meters (if applicable)'
    },
    channelDepthM: {
        type: Number,
        min: 0,
        comment: 'Channel depth in meters'
    },
    berthLengthM: {
        type: Number,
        min: 0,
        comment: 'Maximum berth length in meters'
    },
    maxVesselLOA: {
        type: Number,
        min: 0,
        comment: 'Maximum vessel length overall (LOA) in meters'
    },
    maxVesselDWT: {
        type: Number,
        min: 0,
        comment: 'Maximum vessel deadweight tonnage'
    },
    lighteringCapable: {
        type: Boolean,
        default: false,
        comment: 'Whether port can serve as lightering port for other shallow ports'
    },
    requiresLightering: {
        type: Boolean,
        default: false,
        comment: 'Whether large vessels require lightering before calling this port'
    },
    lighteringPorts: [{
        type: String,
        uppercase: true,
        comment: 'Ports that can serve as lightering ports for this port'
    }],
    operationalConstraints: {
        tidalWindows: {
            type: Boolean,
            default: false
        },
        weatherSensitive: {
            type: Boolean,
            default: false
        },
        pilotageRequired: {
            type: Boolean,
            default: true
        },
        tugAssistance: {
            type: Boolean,
            default: false
        }
    },
    coordinates: {
        latitude: Number,
        longitude: Number
    },
    notes: {
        type: String,
        trim: true
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    }
}, {
    timestamps: true
});

// Indexes
portHydrographySchema.index({ category: 1, maxDraughtM: -1 });
portHydrographySchema.index({ lighteringCapable: 1, maxDraughtM: -1 });

// Static method to get deep water ports
portHydrographySchema.statics.getDeepWaterPorts = async function (minDraught = 15) {
    return this.find({
        category: 'DEEP_WATER',
        maxDraughtM: { $gte: minDraught },
        isActive: true
    }).sort({ maxDraughtM: -1 });
};

// Static method to get lightering capable ports
portHydrographySchema.statics.getLighteringPorts = async function () {
    return this.find({
        lighteringCapable: true,
        isActive: true
    }).sort({ maxDraughtM: -1 });
};

// Static method to get ports requiring lightering
portHydrographySchema.statics.getPortsRequiringLightering = async function () {
    return this.find({
        requiresLightering: true,
        isActive: true
    });
};

// Method to check if vessel can call this port directly
portHydrographySchema.methods.canAccommodateVessel = function (vesselDraught, vesselLOA, vesselDWT) {
    const draughtOk = !vesselDraught || vesselDraught <= this.maxDraughtM;
    const loaOk = !vesselLOA || !this.maxVesselLOA || vesselLOA <= this.maxVesselLOA;
    const dwtOk = !vesselDWT || !this.maxVesselDWT || vesselDWT <= this.maxVesselDWT;

    return {
        canAccommodate: draughtOk && loaOk && dwtOk,
        constraints: {
            draught: draughtOk,
            loa: loaOk,
            dwt: dwtOk
        },
        requiresLightering: this.requiresLightering && (!draughtOk || !dwtOk)
    };
};

// Method to get suitable lightering ports for this port
portHydrographySchema.methods.getSuitableLighteringPorts = async function () {
    if (!this.requiresLightering) {
        return [];
    }

    const PortHydrography = this.constructor;
    return PortHydrography.find({
        portCode: { $in: this.lighteringPorts },
        lighteringCapable: true,
        isActive: true
    }).sort({ maxDraughtM: -1 });
};

module.exports = mongoose.model('PortHydrography', portHydrographySchema);
