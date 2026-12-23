/**
 * Rake Management API Routes
 * 
 * Endpoints for rake availability, reservation, scheduling, and allocation
 */

const express = require('express');
const router = express.Router();
const rakeService = require('../services/rakeService');
const Rake = require('../models/Rake');
const RakeSchedule = require('../models/RakeSchedule');
const RakeEventLog = require('../models/RakeEventLog');
const { protect, authorize } = require('../middleware/auth.middleware');

/**
 * GET /api/rakes/available
 * Get available rakes for a port and time window
 */
router.get('/available', protect, async (req, res) => {
    try {
        const { portCode, start, end, rakeType } = req.query;

        if (!portCode || !start || !end) {
            return res.status(400).json({
                error: 'portCode, start, and end are required'
            });
        }

        const rakes = await rakeService.getAvailableRakes({
            portCode,
            startWindow: start,
            endWindow: end,
            rakeType
        });

        res.json({
            success: true,
            count: rakes.length,
            rakes
        });

    } catch (error) {
        console.error('Get available rakes error:', error);
        res.status(500).json({
            error: 'Failed to get available rakes',
            message: error.message
        });
    }
});

/**
 * POST /api/rakes/reserve
 * Reserve a rake for a plan
 */
router.post('/reserve', protect, authorize('central-logistics-planner', 'planner'), async (req, res) => {
    try {
        const { rakeId, planId, slot } = req.body;

        if (!rakeId || !planId || !slot) {
            return res.status(400).json({
                error: 'rakeId, planId, and slot are required'
            });
        }

        const result = await rakeService.reserveRake(
            rakeId,
            planId,
            slot,
            req.user._id
        );

        res.status(201).json({
            success: true,
            message: 'Rake reserved successfully',
            schedule: result.schedule,
            slot: result.slot
        });

    } catch (error) {
        console.error('Reserve rake error:', error);

        if (error.message.includes('not available')) {
            return res.status(409).json({
                error: 'RAKE_NOT_AVAILABLE',
                message: error.message
            });
        }

        res.status(500).json({
            error: 'Failed to reserve rake',
            message: error.message
        });
    }
});

/**
 * POST /api/rakes/release
 * Release a rake reservation
 */
router.post('/release', protect, authorize('central-logistics-planner', 'planner'), async (req, res) => {
    try {
        const { scheduleId } = req.body;

        if (!scheduleId) {
            return res.status(400).json({
                error: 'scheduleId is required'
            });
        }

        const result = await rakeService.releaseRakeReservation(
            scheduleId,
            req.user._id
        );

        res.json({
            success: true,
            message: result.message
        });

    } catch (error) {
        console.error('Release rake error:', error);
        res.status(500).json({
            error: 'Failed to release rake',
            message: error.message
        });
    }
});

/**
 * POST /api/rakes/simulate-allocation
 * Simulate rake allocation for a plan
 */
router.post('/simulate-allocation', protect, async (req, res) => {
    try {
        const plan = req.body;

        if (!plan.legs || !Array.isArray(plan.legs)) {
            return res.status(400).json({
                error: 'Plan must include legs array'
            });
        }

        const simulation = await rakeService.simulateRakeAllocation(plan);

        res.json({
            success: true,
            simulation
        });

    } catch (error) {
        console.error('Simulate allocation error:', error);
        res.status(500).json({
            error: 'Failed to simulate allocation',
            message: error.message
        });
    }
});

/**
 * POST /api/rakes/auto-assign
 * Auto-assign rakes for a plan
 */
router.post('/auto-assign', protect, authorize('central-logistics-planner', 'planner'), async (req, res) => {
    try {
        const plan = req.body;

        if (!plan.planId || !plan.legs) {
            return res.status(400).json({
                error: 'Plan must include planId and legs'
            });
        }

        const result = await rakeService.autoAssignRakes(plan, req.user._id);

        if (!result.success) {
            return res.status(409).json({
                success: false,
                message: result.message,
                simulation: result.simulation
            });
        }

        res.json({
            success: true,
            message: 'Rakes auto-assigned successfully',
            assignments: result.assignments,
            simulation: result.simulation
        });

    } catch (error) {
        console.error('Auto-assign rakes error:', error);
        res.status(500).json({
            error: 'Failed to auto-assign rakes',
            message: error.message
        });
    }
});

/**
 * GET /api/rakes/siding/:portCode
 * Get siding capacity and occupancy for a port
 */
router.get('/siding/:portCode', protect, async (req, res) => {
    try {
        const { portCode } = req.params;
        const { windowStart, windowEnd } = req.query;

        if (!windowStart || !windowEnd) {
            return res.status(400).json({
                error: 'windowStart and windowEnd are required'
            });
        }

        const capacity = await rakeService.checkSidingCapacity(portCode, {
            startTime: windowStart,
            endTime: windowEnd
        });

        res.json({
            success: true,
            portCode,
            capacity
        });

    } catch (error) {
        console.error('Get siding capacity error:', error);
        res.status(500).json({
            error: 'Failed to get siding capacity',
            message: error.message
        });
    }
});

/**
 * GET /api/rakes/events/:rakeId
 * Get event log for a rake
 */
router.get('/events/:rakeId', protect, async (req, res) => {
    try {
        const { rakeId } = req.params;
        const { startDate, endDate, eventType, limit } = req.query;

        const events = await RakeEventLog.getRakeHistory(rakeId, {
            startDate,
            endDate,
            eventType,
            limit: limit ? parseInt(limit) : 100
        });

        res.json({
            success: true,
            rakeId,
            count: events.length,
            events
        });

    } catch (error) {
        console.error('Get rake events error:', error);
        res.status(500).json({
            error: 'Failed to get rake events',
            message: error.message
        });
    }
});

/**
 * GET /api/rakes
 * Get all rakes with optional filters
 */
router.get('/', async (req, res) => {
    try {
        const { rakeType, status, currentLocation } = req.query;

        // Try to get rakes, fallback to empty array if method doesn't exist
        let rakes = [];
        try {
            if (Rake.getAvailableRakes) {
                rakes = await Rake.getAvailableRakes({
                    rakeType,
                    currentLocation
                });
            } else {
                rakes = await Rake.find({}).limit(100);
            }
        } catch (err) {
            console.log('Rake query fallback:', err.message);
            rakes = await Rake.find({}).limit(100);
        }

        res.json({
            success: true,
            count: rakes.length,
            data: rakes,
            rakes
        });

    } catch (error) {
        console.error('Get rakes error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get rakes',
            message: error.message,
            data: []
        });
    }
});

/**
 * GET /api/rakes/schedules
 * Get rake schedules with filters
 */
router.get('/schedules', protect, async (req, res) => {
    try {
        const { portCode, rakeId, status, startDate, endDate } = req.query;

        let query = {};

        if (portCode) query.portCode = portCode.toUpperCase();
        if (rakeId) query.rakeId = rakeId;
        if (status) query.status = status;

        if (startDate || endDate) {
            const schedules = await RakeSchedule.findInTimeRange(
                startDate || new Date(),
                endDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                query
            );

            return res.json({
                success: true,
                count: schedules.length,
                schedules
            });
        }

        const schedules = await RakeSchedule.find(query)
            .sort({ scheduledStart: 1 })
            .limit(100);

        res.json({
            success: true,
            count: schedules.length,
            schedules
        });

    } catch (error) {
        console.error('Get schedules error:', error);
        res.status(500).json({
            error: 'Failed to get schedules',
            message: error.message
        });
    }
});

/**
 * PUT /api/rakes/schedules/:scheduleId/status
 * Update schedule status (for field operations)
 */
router.put('/schedules/:scheduleId/status', protect, authorize('port-operations', 'rail-controller', 'planner'), async (req, res) => {
    try {
        const { scheduleId } = req.params;
        const { status, actualStart, actualEnd, notes } = req.body;

        const schedule = await RakeSchedule.findOne({ scheduleId });

        if (!schedule) {
            return res.status(404).json({
                error: 'Schedule not found'
            });
        }

        schedule.status = status;
        if (actualStart) schedule.actualStart = new Date(actualStart);
        if (actualEnd) schedule.actualEnd = new Date(actualEnd);
        if (notes) schedule.notes = notes;
        schedule.updatedBy = req.user._id;

        await schedule.save();

        // Log event
        await RakeEventLog.logEvent({
            rakeId: schedule.rakeId,
            eventType: 'STATUS_CHANGED',
            timestamp: new Date(),
            portCode: schedule.portCode,
            scheduleId,
            planId: schedule.planId,
            detail: { oldStatus: schedule.status, newStatus: status },
            recordedBy: req.user._id
        });

        res.json({
            success: true,
            message: 'Schedule status updated',
            schedule
        });

    } catch (error) {
        console.error('Update schedule status error:', error);
        res.status(500).json({
            error: 'Failed to update schedule status',
            message: error.message
        });
    }
});

/**
 * GET /api/rakes/turnaround/:portCode/:rakeType
 * Get turnaround time for port and rake type
 */
router.get('/turnaround/:portCode/:rakeType', protect, async (req, res) => {
    try {
        const { portCode, rakeType } = req.params;

        const turnaround = await rakeService.computeRakeTurnaround(rakeType, portCode);

        res.json({
            success: true,
            portCode,
            rakeType,
            turnaround
        });

    } catch (error) {
        console.error('Get turnaround error:', error);
        res.status(500).json({
            error: 'Failed to get turnaround time',
            message: error.message
        });
    }
});

module.exports = router;
