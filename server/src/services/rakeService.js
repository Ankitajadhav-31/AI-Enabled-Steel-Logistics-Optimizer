/**
 * Rake Service
 * 
 * Handles rake availability, reservation, scheduling, and allocation simulation
 */

const Rake = require('../models/Rake');
const RakeAvailabilitySlot = require('../models/RakeAvailabilitySlot');
const RakeSchedule = require('../models/RakeSchedule');
const RakeTurnaroundRule = require('../models/RakeTurnaroundRule');
const SidingCapacity = require('../models/SidingCapacity');
const RailConstraintConfig = require('../models/RailConstraintConfig');
const RakeEventLog = require('../models/RakeEventLog');
const mongoose = require('mongoose');

// Cache for turnaround rules (TTL: 5 minutes)
const turnaroundCache = new Map();
const TURNAROUND_CACHE_TTL = 5 * 60 * 1000;

/**
 * Get available rakes for a given port and time window
 */
async function getAvailableRakes(filters) {
    const { portCode, startWindow, endWindow, rakeType } = filters;

    try {
        // Find available slots
        const slots = await RakeAvailabilitySlot.findAvailableSlots({
            portCode,
            startWindow,
            endWindow,
            rakeType,
            status: 'AVAILABLE'
        });

        // Get rake details
        const rakeIds = [...new Set(slots.map(s => s.rakeId))];
        const rakes = await Rake.find({
            rakeId: { $in: rakeIds },
            status: 'ACTIVE'
        });

        // Combine rake info with slots
        const result = rakes.map(rake => {
            const rakeSlots = slots.filter(s => s.rakeId === rake.rakeId);
            return {
                rakeId: rake.rakeId,
                rakeType: rake.rakeType,
                capacityTons: rake.capacityTons,
                currentLocation: rake.currentLocation,
                availableSlots: rakeSlots.map(s => ({
                    slotId: s._id,
                    availableFrom: s.availableFrom,
                    availableUntil: s.availableUntil,
                    portCode: s.portCode
                }))
            };
        });

        return result;

    } catch (error) {
        console.error('Get available rakes error:', error);
        throw error;
    }
}

/**
 * Reserve a rake for a plan (with transaction support)
 */
async function reserveRake(rakeId, planId, slot, userId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { slotId, portCode, loadTons, scheduledStart, scheduledEnd } = slot;

        // Find and lock the slot
        const availabilitySlot = await RakeAvailabilitySlot.findById(slotId).session(session);

        if (!availabilitySlot) {
            throw new Error('Slot not found');
        }

        if (availabilitySlot.status !== 'AVAILABLE') {
            throw new Error('Slot is not available');
        }

        // Reserve the slot
        availabilitySlot.status = 'RESERVED';
        availabilitySlot.reservedBy = userId;
        availabilitySlot.planId = planId;
        await availabilitySlot.save({ session });

        // Get turnaround time
        const rake = await Rake.findOne({ rakeId }).session(session);
        if (!rake) {
            throw new Error('Rake not found');
        }

        const turnaround = await computeRakeTurnaround(rake.rakeType, portCode);

        // Create schedule
        const scheduleId = `SCH-${rakeId}-${Date.now()}`;
        const schedule = new RakeSchedule({
            scheduleId,
            rakeId,
            planId,
            portCode,
            loadTons,
            scheduledStart: new Date(scheduledStart),
            scheduledEnd: new Date(scheduledEnd),
            status: 'SCHEDULED',
            slotId: availabilitySlot._id,
            turnaroundHours: turnaround.default,
            createdBy: userId
        });

        await schedule.save({ session });

        // Log event
        await RakeEventLog.logEvent({
            rakeId,
            eventType: 'RESERVED',
            timestamp: new Date(),
            portCode,
            scheduleId,
            planId,
            detail: { loadTons, scheduledStart, scheduledEnd },
            recordedBy: userId
        });

        await session.commitTransaction();

        return {
            success: true,
            schedule,
            slot: availabilitySlot
        };

    } catch (error) {
        await session.abortTransaction();
        console.error('Reserve rake error:', error);
        throw error;
    } finally {
        session.endSession();
    }
}

/**
 * Release a rake reservation
 */
async function releaseRakeReservation(scheduleId, userId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // Find schedule
        const schedule = await RakeSchedule.findOne({ scheduleId }).session(session);

        if (!schedule) {
            throw new Error('Schedule not found');
        }

        if (schedule.status === 'COMPLETED') {
            throw new Error('Cannot release completed schedule');
        }

        // Release slot
        if (schedule.slotId) {
            const slot = await RakeAvailabilitySlot.findById(schedule.slotId).session(session);
            if (slot && slot.status === 'RESERVED') {
                slot.status = 'AVAILABLE';
                slot.reservedBy = undefined;
                slot.planId = undefined;
                await slot.save({ session });
            }
        }

        // Update schedule
        schedule.status = 'CANCELLED';
        schedule.updatedBy = userId;
        await schedule.save({ session });

        // Log event
        await RakeEventLog.logEvent({
            rakeId: schedule.rakeId,
            eventType: 'RELEASED',
            timestamp: new Date(),
            portCode: schedule.portCode,
            scheduleId,
            planId: schedule.planId,
            recordedBy: userId
        });

        await session.commitTransaction();

        return {
            success: true,
            message: 'Reservation released successfully'
        };

    } catch (error) {
        await session.abortTransaction();
        console.error('Release reservation error:', error);
        throw error;
    } finally {
        session.endSession();
    }
}

/**
 * Simulate rake allocation for a plan
 */
async function simulateRakeAllocation(plan, options = {}) {
    try {
        const { legs = [], totalCargoTons = 0 } = plan;
        const config = await RailConstraintConfig.getActiveConfig();

        const allocations = [];
        const shortages = [];
        let totalShortageCost = 0;
        let totalDelayCost = 0;

        for (const leg of legs) {
            const { portCode, plannedLoadTons, plannedStart, plannedEnd, rakeType = 'BOXN' } = leg;

            // Calculate rakes needed
            const rake = await Rake.findOne({ rakeType, status: 'ACTIVE' });
            if (!rake) {
                shortages.push({
                    portCode,
                    reason: 'No rakes of this type available',
                    rakesNeeded: Math.ceil(plannedLoadTons / 2700) // Default capacity
                });
                continue;
            }

            const rakesNeeded = Math.ceil(plannedLoadTons / rake.capacityTons);

            // Get available rakes
            const availableRakes = await getAvailableRakes({
                portCode,
                startWindow: plannedStart,
                endWindow: plannedEnd,
                rakeType
            });

            // Check siding capacity
            const sidingCapacity = await checkSidingCapacity(portCode, {
                startTime: plannedStart,
                endTime: plannedEnd
            });

            if (availableRakes.length >= rakesNeeded && sidingCapacity.available >= rakesNeeded) {
                // Sufficient rakes available
                allocations.push({
                    portCode,
                    rakesNeeded,
                    rakesAllocated: rakesNeeded,
                    rakes: availableRakes.slice(0, rakesNeeded).map(r => ({
                        rakeId: r.rakeId,
                        capacityTons: r.capacityTons,
                        slot: r.availableSlots[0]
                    })),
                    status: 'ALLOCATED'
                });
            } else {
                // Shortage
                const shortage = rakesNeeded - Math.min(availableRakes.length, sidingCapacity.available);
                const allocated = rakesNeeded - shortage;

                shortages.push({
                    portCode,
                    rakesNeeded,
                    rakesAvailable: availableRakes.length,
                    sidingAvailable: sidingCapacity.available,
                    shortage,
                    reason: availableRakes.length < rakesNeeded
                        ? 'Insufficient rakes available'
                        : 'Insufficient siding capacity'
                });

                if (allocated > 0) {
                    allocations.push({
                        portCode,
                        rakesNeeded,
                        rakesAllocated: allocated,
                        rakes: availableRakes.slice(0, allocated).map(r => ({
                            rakeId: r.rakeId,
                            capacityTons: r.capacityTons,
                            slot: r.availableSlots[0]
                        })),
                        status: 'PARTIAL'
                    });
                }

                // Calculate shortage cost
                const costs = config.calculateShortageCost(shortage, 0);
                totalShortageCost += costs.shortageCost;
            }
        }

        const hasShortages = shortages.length > 0;
        const totalShortageCount = shortages.reduce((sum, s) => sum + s.shortage, 0);

        return {
            feasible: !hasShortages || config.softAllowShortage,
            allocations,
            shortages,
            summary: {
                totalRakesNeeded: allocations.reduce((sum, a) => sum + a.rakesNeeded, 0),
                totalRakesAllocated: allocations.reduce((sum, a) => sum + a.rakesAllocated, 0),
                totalShortage: totalShortageCount,
                shortageCostInr: totalShortageCost,
                delayCostInr: totalDelayCost,
                totalCostInr: totalShortageCost + totalDelayCost
            },
            config: {
                softAllowShortage: config.softAllowShortage,
                costPerRakeShortageInr: config.costPerRakeShortageInr,
                penaltyPerHourDelayInr: config.penaltyPerHourDelayInr
            }
        };

    } catch (error) {
        console.error('Simulate rake allocation error:', error);
        throw error;
    }
}

/**
 * Compute rake turnaround time
 */
async function computeRakeTurnaround(rakeType, portCode) {
    const cacheKey = `${portCode}-${rakeType}`;
    const cached = turnaroundCache.get(cacheKey);

    if (cached && (Date.now() - cached.timestamp < TURNAROUND_CACHE_TTL)) {
        return cached.data;
    }

    const turnaround = await RakeTurnaroundRule.getTurnaroundHours(portCode, rakeType);

    turnaroundCache.set(cacheKey, {
        data: turnaround,
        timestamp: Date.now()
    });

    return turnaround;
}

/**
 * Check siding capacity
 */
async function checkSidingCapacity(portCode, timeRange) {
    try {
        const { startTime, endTime } = timeRange;

        // Get port capacity
        const capacity = await SidingCapacity.getPortCapacity(portCode);

        if (capacity.totalCapacity === 0) {
            return {
                available: 0,
                capacity: 0,
                occupancy: 0,
                overbooking: 0,
                message: 'No siding capacity configured for this port'
            };
        }

        // Get scheduled rakes in this time window
        const scheduledRakes = await RakeSchedule.findInTimeRange(startTime, endTime, {
            portCode,
            status: { $in: ['SCHEDULED', 'LOADING', 'IN_TRANSIT'] }
        });

        const plannedOccupancy = scheduledRakes.length;
        const available = Math.max(0, capacity.totalCapacity - plannedOccupancy);
        const overbooking = Math.max(0, plannedOccupancy - capacity.totalCapacity);

        return {
            available,
            capacity: capacity.totalCapacity,
            occupancy: plannedOccupancy,
            overbooking,
            utilizationPercent: (plannedOccupancy / capacity.totalCapacity * 100).toFixed(1),
            sidings: capacity.sidings
        };

    } catch (error) {
        console.error('Check siding capacity error:', error);
        throw error;
    }
}

/**
 * Auto-assign rakes for a plan
 */
async function autoAssignRakes(plan, userId) {
    try {
        const simulation = await simulateRakeAllocation(plan);

        if (!simulation.feasible) {
            return {
                success: false,
                message: 'Cannot auto-assign: rake shortages detected',
                simulation
            };
        }

        const assignments = [];

        for (const allocation of simulation.allocations) {
            if (allocation.status === 'ALLOCATED') {
                for (const rake of allocation.rakes) {
                    const reservation = await reserveRake(
                        rake.rakeId,
                        plan.planId,
                        {
                            slotId: rake.slot.slotId,
                            portCode: allocation.portCode,
                            loadTons: rake.capacityTons,
                            scheduledStart: rake.slot.availableFrom,
                            scheduledEnd: rake.slot.availableUntil
                        },
                        userId
                    );

                    assignments.push(reservation.schedule);
                }
            }
        }

        return {
            success: true,
            assignments,
            simulation
        };

    } catch (error) {
        console.error('Auto-assign rakes error:', error);
        throw error;
    }
}

/**
 * Clear turnaround cache
 */
function clearTurnaroundCache() {
    turnaroundCache.clear();
}

module.exports = {
    getAvailableRakes,
    reserveRake,
    releaseRakeReservation,
    simulateRakeAllocation,
    computeRakeTurnaround,
    checkSidingCapacity,
    autoAssignRakes,
    clearTurnaroundCache
};
