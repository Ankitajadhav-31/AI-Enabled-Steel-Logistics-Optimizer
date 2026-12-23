const mongoose = require('mongoose');

const rakeAvailabilitySlotSchema = new mongoose.Schema({
    rakeId: {
        type: String,
        required: true,
        ref: 'Rake',
        index: true
    },
    portCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        index: true
    },
    availableFrom: {
        type: Date,
        required: true,
        index: true
    },
    availableUntil: {
        type: Date,
        required: true,
        index: true
    },
    status: {
        type: String,
        required: true,
        enum: ['AVAILABLE', 'RESERVED', 'IN_TRANSIT', 'MAINTENANCE', 'LOADING', 'UNLOADING'],
        default: 'AVAILABLE',
        index: true
    },
    reservedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    planId: {
        type: String,
        ref: 'Plan'
    },
    comment: {
        type: String,
        trim: true
    }
}, {
    timestamps: true
});

// Compound indexes
rakeAvailabilitySlotSchema.index({ rakeId: 1, availableFrom: 1, availableUntil: 1 });
rakeAvailabilitySlotSchema.index({ portCode: 1, status: 1, availableFrom: 1 });
rakeAvailabilitySlotSchema.index({ status: 1, availableFrom: 1, availableUntil: 1 });

// Static method to find available slots
rakeAvailabilitySlotSchema.statics.findAvailableSlots = async function (filters) {
    const { portCode, startWindow, endWindow, rakeType, status = 'AVAILABLE' } = filters;

    const query = { status };

    if (portCode) {
        query.portCode = portCode.toUpperCase();
    }

    // Find slots that overlap with the requested window
    if (startWindow && endWindow) {
        query.$or = [
            // Slot starts within window
            { availableFrom: { $gte: new Date(startWindow), $lte: new Date(endWindow) } },
            // Slot ends within window
            { availableUntil: { $gte: new Date(startWindow), $lte: new Date(endWindow) } },
            // Slot encompasses entire window
            {
                availableFrom: { $lte: new Date(startWindow) },
                availableUntil: { $gte: new Date(endWindow) }
            }
        ];
    }

    let slots = await this.find(query).sort({ availableFrom: 1 });

    // Filter by rake type if specified
    if (rakeType) {
        const Rake = mongoose.model('Rake');
        const rakeIds = (await Rake.find({ rakeType }).select('rakeId')).map(r => r.rakeId);
        slots = slots.filter(slot => rakeIds.includes(slot.rakeId));
    }

    return slots;
};

// Method to check if slot overlaps with another time range
rakeAvailabilitySlotSchema.methods.overlaps = function (startTime, endTime) {
    const slotStart = this.availableFrom.getTime();
    const slotEnd = this.availableUntil.getTime();
    const rangeStart = new Date(startTime).getTime();
    const rangeEnd = new Date(endTime).getTime();

    return (
        (rangeStart >= slotStart && rangeStart < slotEnd) ||
        (rangeEnd > slotStart && rangeEnd <= slotEnd) ||
        (rangeStart <= slotStart && rangeEnd >= slotEnd)
    );
};

// Method to reserve slot
rakeAvailabilitySlotSchema.methods.reserve = async function (userId, planId) {
    if (this.status !== 'AVAILABLE') {
        throw new Error('Slot is not available for reservation');
    }

    this.status = 'RESERVED';
    this.reservedBy = userId;
    this.planId = planId;

    return this.save();
};

// Method to release reservation
rakeAvailabilitySlotSchema.methods.release = async function () {
    if (this.status !== 'RESERVED') {
        throw new Error('Slot is not reserved');
    }

    this.status = 'AVAILABLE';
    this.reservedBy = undefined;
    this.planId = undefined;

    return this.save();
};

module.exports = mongoose.model('RakeAvailabilitySlot', rakeAvailabilitySlotSchema);
