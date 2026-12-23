/**
 * Scheduler Routes
 * Expand monthly plans to daily schedules
 */

const express = require('express');
const router = express.Router();
const DailySchedule = require('../models/DailySchedule');
const MonthlyToDailyLink = require('../models/MonthlyToDailyLink');
const schedulerService = require('../services/schedulerService');
const dailyOpsService = require('../services/dailyOpsService');

// POST /api/scheduler/expand - Expand monthly plan to daily schedules
router.post('/expand', async (req, res) => {
    try {
        const { planVersionId, horizonDays = 14, mode = 'GREEDY' } = req.body;
        const userId = req.user?.id || 'system';

        if (!planVersionId) {
            return res.status(400).json({ success: false, error: 'planVersionId required' });
        }

        const result = await schedulerService.expandMonthlyToDaily(
            planVersionId, horizonDays, mode, userId
        );

        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error expanding schedule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/scheduler/preview - Preview expansion without persisting
router.post('/preview', async (req, res) => {
    try {
        const { planVersionId, horizonDays = 14 } = req.body;

        if (!planVersionId) {
            return res.status(400).json({ success: false, error: 'planVersionId required' });
        }

        const preview = await schedulerService.previewExpansion(planVersionId, horizonDays);
        res.json({ success: true, ...preview });
    } catch (error) {
        console.error('Error previewing expansion:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/scheduler/rebuild - Rebuild schedules for date range (admin)
router.post('/rebuild', async (req, res) => {
    try {
        const { planVersionId, startDate, endDate } = req.body;
        const userId = req.user?.id || 'system';

        if (!planVersionId || !startDate || !endDate) {
            return res.status(400).json({ success: false, error: 'planVersionId, startDate, endDate required' });
        }

        const result = await schedulerService.rebuildSchedules(
            planVersionId, startDate, endDate, userId
        );

        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error rebuilding schedules:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/schedules - List schedules
router.get('/schedules', async (req, res) => {
    try {
        const { date, planId, planVersionId, status, from, to, limit = 30 } = req.query;
        const query = {};

        if (date) {
            const d = new Date(date);
            query.date = { $gte: d, $lt: new Date(d.getTime() + 24 * 60 * 60 * 1000) };
        }
        if (planId) query.planId = planId;
        if (planVersionId) query.planVersionId = planVersionId;
        if (status) query.status = status;
        if (from || to) {
            query.date = query.date || {};
            if (from) query.date.$gte = new Date(from);
            if (to) query.date.$lte = new Date(to);
        }

        const schedules = await DailySchedule.find(query)
            .sort({ date: 1 })
            .limit(parseInt(limit));

        res.json({ success: true, schedules, count: schedules.length });
    } catch (error) {
        console.error('Error fetching schedules:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/schedules/:scheduleId - Get schedule by ID
router.get('/schedules/:scheduleId', async (req, res) => {
    try {
        const schedule = await dailyOpsService.getSchedule(req.params.scheduleId);
        if (!schedule) {
            return res.status(404).json({ success: false, error: 'Schedule not found' });
        }

        // Get exceptions
        const exceptions = await dailyOpsService.getExceptions(req.params.scheduleId);

        // Check lock status
        const lock = await dailyOpsService.checkScheduleLock(req.params.scheduleId);

        res.json({ success: true, schedule, exceptions, lock });
    } catch (error) {
        console.error('Error fetching schedule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/schedules/:scheduleId/kpis - Get schedule KPIs
router.get('/schedules/:scheduleId/kpis', async (req, res) => {
    try {
        const schedule = await dailyOpsService.getSchedule(req.params.scheduleId);
        if (!schedule) {
            return res.status(404).json({ success: false, error: 'Schedule not found' });
        }

        const kpis = {
            scheduleId: schedule.scheduleId,
            date: schedule.date,
            summary: schedule.summary,
            completionRate: schedule.summary.assignmentCount > 0
                ? (schedule.summary.completedCount / schedule.summary.assignmentCount) * 100
                : 0,
            delayRate: schedule.summary.assignmentCount > 0
                ? (schedule.summary.delayedCount / schedule.summary.assignmentCount) * 100
                : 0,
            exceptionRate: schedule.summary.assignmentCount > 0
                ? (schedule.summary.exceptionCount / schedule.summary.assignmentCount) * 100
                : 0,
            tonsVariance: schedule.summary.totalActualTons - schedule.summary.totalPlannedTons,
            tonsVariancePercent: schedule.summary.totalPlannedTons > 0
                ? ((schedule.summary.totalActualTons - schedule.summary.totalPlannedTons) / schedule.summary.totalPlannedTons) * 100
                : 0
        };

        res.json({ success: true, kpis });
    } catch (error) {
        console.error('Error fetching schedule KPIs:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/schedules/:scheduleId/lock - Lock schedule
router.post('/schedules/:scheduleId/lock', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const userName = req.user?.name || 'System';
        const { reason } = req.body;

        const result = await dailyOpsService.lockSchedule(
            req.params.scheduleId, userId, userName, reason
        );

        res.json({ success: result.success, ...result });
    } catch (error) {
        console.error('Error locking schedule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/schedules/:scheduleId/unlock - Unlock schedule
router.post('/schedules/:scheduleId/unlock', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const released = await dailyOpsService.unlockSchedule(req.params.scheduleId, userId);
        res.json({ success: true, released });
    } catch (error) {
        console.error('Error unlocking schedule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/schedules/:scheduleId/assignments/:assignmentId/adjust - Adjust assignment
router.post('/schedules/:scheduleId/assignments/:assignmentId/adjust', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const schedule = await dailyOpsService.adjustAssignment(
            req.params.scheduleId,
            req.params.assignmentId,
            req.body,
            userId
        );
        res.json({ success: true, schedule });
    } catch (error) {
        console.error('Error adjusting assignment:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/schedules/:scheduleId/assignments/:assignmentId/exception - Apply exception
router.post('/schedules/:scheduleId/assignments/:assignmentId/exception', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const result = await dailyOpsService.applyException(
            req.params.scheduleId,
            req.params.assignmentId,
            req.body,
            userId
        );
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error applying exception:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/schedules/:scheduleId/assignments/:assignmentId/suggest-contingencies
router.post('/schedules/:scheduleId/assignments/:assignmentId/suggest-contingencies', async (req, res) => {
    try {
        const suggestions = await schedulerService.suggestContingencies(req.params.assignmentId);
        res.json({ success: true, ...suggestions });
    } catch (error) {
        console.error('Error suggesting contingencies:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/schedules/:scheduleId/assignments/:assignmentId/reconcile - Reconcile actuals
router.post('/schedules/:scheduleId/assignments/:assignmentId/reconcile', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const result = await dailyOpsService.reconcileDailyActuals(
            req.params.assignmentId,
            req.body,
            userId
        );
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error reconciling actuals:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/scheduler/exceptions - Get all open exceptions
router.get('/exceptions', async (req, res) => {
    try {
        const { planId, status } = req.query;
        const exceptions = await dailyOpsService.getOpenExceptions(planId);
        res.json({ success: true, exceptions, count: exceptions.length });
    } catch (error) {
        console.error('Error fetching exceptions:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/scheduler/exceptions/:exceptionId/resolve - Resolve exception
router.post('/exceptions/:exceptionId/resolve', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const exception = await dailyOpsService.resolveException(
            req.params.exceptionId,
            req.body,
            userId
        );
        res.json({ success: true, exception });
    } catch (error) {
        console.error('Error resolving exception:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/scheduler/traceability/:monthlyLineId - Get traceability for monthly line
router.get('/traceability/:monthlyLineId', async (req, res) => {
    try {
        const { monthlyPlanId } = req.query;
        const query = { monthlyLineId: req.params.monthlyLineId };
        if (monthlyPlanId) query.monthlyPlanId = monthlyPlanId;

        const links = await MonthlyToDailyLink.find(query).sort({ date: 1 });

        // Calculate cumulative stats
        const stats = {
            totalPlanned: links.reduce((sum, l) => sum + (l.plannedTons || 0), 0),
            totalActual: links.reduce((sum, l) => sum + (l.actualTons || 0), 0),
            assignmentCount: links.length,
            completedCount: links.filter(l => l.status === 'COMPLETED').length,
            exceptionCount: links.filter(l => l.hasException).length
        };
        stats.variance = stats.totalActual - stats.totalPlanned;
        stats.variancePercent = stats.totalPlanned > 0 ? (stats.variance / stats.totalPlanned) * 100 : 0;

        res.json({ success: true, links, stats });
    } catch (error) {
        console.error('Error fetching traceability:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
