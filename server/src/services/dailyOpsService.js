/**
 * Daily Operations Service
 * Handles daily schedule edits, exceptions, and reconciliation
 */

const DailySchedule = require('../models/DailySchedule');
const DailyException = require('../models/DailyException');
const MonthlyToDailyLink = require('../models/MonthlyToDailyLink');
const ScheduleLock = require('../models/ScheduleLock');
const ScheduleVersion = require('../models/ScheduleVersion');
const auditService = require('./auditService');
const logger = require('../config/logger');

class DailyOpsService {
    /**
     * Get schedule by ID
     */
    async getSchedule(scheduleId) {
        return DailySchedule.findOne({ scheduleId });
    }

    /**
     * Get schedules for a date range
     */
    async getSchedulesByDateRange(startDate, endDate, planId = null) {
        const query = {
            date: { $gte: new Date(startDate), $lte: new Date(endDate) }
        };
        if (planId) query.planId = planId;

        return DailySchedule.find(query).sort({ date: 1 });
    }

    /**
     * Lock a schedule for editing
     */
    async lockSchedule(scheduleId, userId, userName, reason = 'Editing') {
        return ScheduleLock.acquireLock('SCHEDULE', scheduleId, userId, userName, 15, reason);
    }

    /**
     * Unlock a schedule
     */
    async unlockSchedule(scheduleId, userId) {
        return ScheduleLock.releaseLock('SCHEDULE', scheduleId, userId);
    }

    /**
     * Check if schedule is locked
     */
    async checkScheduleLock(scheduleId) {
        return ScheduleLock.checkLock('SCHEDULE', scheduleId);
    }

    /**
     * Adjust an assignment (manual edit)
     */
    async adjustAssignment(scheduleId, assignmentId, adjustments, userId) {
        const schedule = await DailySchedule.findOne({ scheduleId });
        if (!schedule) throw new Error('Schedule not found');

        // Check lock
        const lock = await this.checkScheduleLock(scheduleId);
        if (lock && lock.lockedBy !== userId) {
            throw new Error(`Schedule is locked by ${lock.lockedByName || lock.lockedBy}`);
        }

        const assignmentIndex = schedule.dayAssignments.findIndex(a => a.assignmentId === assignmentId);
        if (assignmentIndex === -1) throw new Error('Assignment not found');

        const assignment = schedule.dayAssignments[assignmentIndex];
        const oldValues = { ...assignment.toObject() };

        // Apply adjustments
        const allowedFields = ['eta', 'berthWindowStart', 'berthWindowEnd', 'plannedTons', 'plannedRakes', 'assignedRakes', 'status', 'reason'];
        for (const [key, value] of Object.entries(adjustments)) {
            if (allowedFields.includes(key)) {
                assignment[key] = value;
            }
        }

        // Update summary
        schedule.summary = this._calculateSummary(schedule.dayAssignments);
        schedule.generationLog.push({
            timestamp: new Date(),
            action: 'MANUAL_EDIT',
            details: `Assignment ${assignmentId} adjusted by ${userId}`
        });

        await schedule.save();

        // Create version snapshot
        await this._createScheduleVersion(schedule, userId, 'MANUAL_EDIT');

        // Update traceability link
        await MonthlyToDailyLink.updateOne(
            { assignmentId },
            { plannedTons: assignment.plannedTons, status: assignment.status }
        );

        await auditService.log({
            action: 'ASSIGNMENT_ADJUSTED',
            resourceType: 'DailySchedule',
            resourceId: scheduleId,
            userId,
            details: { assignmentId, adjustments, oldValues }
        });

        return schedule;
    }

    /**
     * Apply an exception to an assignment
     */
    async applyException(scheduleId, assignmentId, exceptionData, userId) {
        const schedule = await DailySchedule.findOne({ scheduleId });
        if (!schedule) throw new Error('Schedule not found');

        const assignment = schedule.dayAssignments.find(a => a.assignmentId === assignmentId);
        if (!assignment) throw new Error('Assignment not found');

        // Create exception record
        const exceptionId = `EX-${scheduleId.replace('SCHED-', '')}-${Date.now()}`;
        const exception = new DailyException({
            exceptionId,
            scheduleId,
            date: schedule.date,
            assignmentId,
            type: exceptionData.type,
            severity: exceptionData.severity || 'MEDIUM',
            reportedBy: userId,
            payload: exceptionData.payload || {},
            monthlyLineId: assignment.monthlyLineId,
            monthlyPlanId: assignment.monthlyPlanId
        });

        // Calculate impact
        exception.impact = this._calculateExceptionImpact(assignment, exceptionData);

        await exception.save();

        // Update assignment
        assignment.hasException = true;
        assignment.exceptionIds = assignment.exceptionIds || [];
        assignment.exceptionIds.push(exceptionId);

        // Update status based on exception type
        if (exceptionData.type === 'DELAY') {
            assignment.status = 'DELAYED';
            if (exceptionData.payload?.newEta) {
                assignment.eta = new Date(exceptionData.payload.newEta);
            }
        } else if (exceptionData.type === 'CANCEL') {
            assignment.status = 'CANCELLED';
        } else if (exceptionData.type === 'DIVERT') {
            assignment.status = 'DIVERTED';
            if (exceptionData.payload?.newPort) {
                assignment.portCode = exceptionData.payload.newPort;
            }
        }

        // Update summary
        schedule.summary = this._calculateSummary(schedule.dayAssignments);
        schedule.generationLog.push({
            timestamp: new Date(),
            action: 'EXCEPTION_APPLIED',
            details: `Exception ${exceptionId} (${exceptionData.type}) applied to ${assignmentId}`
        });

        await schedule.save();

        // Update traceability link
        await MonthlyToDailyLink.updateOne(
            { assignmentId },
            { hasException: true, $push: { exceptionIds: exceptionId }, status: 'EXCEPTION' }
        );

        // Create version snapshot
        await this._createScheduleVersion(schedule, userId, 'EXCEPTION_APPLIED');

        await auditService.log({
            action: 'EXCEPTION_APPLIED',
            resourceType: 'DailyException',
            resourceId: exceptionId,
            userId,
            details: { scheduleId, assignmentId, type: exceptionData.type }
        });

        return { exception, schedule };
    }

    /**
     * Resolve an exception
     */
    async resolveException(exceptionId, resolution, userId) {
        const exception = await DailyException.findOne({ exceptionId });
        if (!exception) throw new Error('Exception not found');

        exception.status = 'RESOLVED';
        exception.resolvedAt = new Date();
        exception.resolvedBy = userId;
        exception.resolutionNotes = resolution.notes;
        exception.resolutionAction = resolution.action;

        await exception.save();

        // Update assignment if needed
        if (resolution.updateAssignment) {
            const schedule = await DailySchedule.findOne({ scheduleId: exception.scheduleId });
            if (schedule) {
                const assignment = schedule.dayAssignments.find(a => a.assignmentId === exception.assignmentId);
                if (assignment) {
                    assignment.contingencyApplied = resolution.action;
                    if (resolution.newStatus) {
                        assignment.status = resolution.newStatus;
                    }
                    await schedule.save();
                }
            }
        }

        await auditService.log({
            action: 'EXCEPTION_RESOLVED',
            resourceType: 'DailyException',
            resourceId: exceptionId,
            userId,
            details: { resolution }
        });

        return exception;
    }

    /**
     * Reconcile daily actuals with planned
     */
    async reconcileDailyActuals(assignmentId, actuals, userId) {
        const schedule = await DailySchedule.findOne({ 'dayAssignments.assignmentId': assignmentId });
        if (!schedule) throw new Error('Assignment not found');

        const assignment = schedule.dayAssignments.find(a => a.assignmentId === assignmentId);
        if (!assignment) throw new Error('Assignment not found');

        // Update actuals
        assignment.actualTons = actuals.tons;
        assignment.actualRakes = actuals.rakes;
        assignment.actualBerthStart = actuals.berthStart ? new Date(actuals.berthStart) : null;
        assignment.actualBerthEnd = actuals.berthEnd ? new Date(actuals.berthEnd) : null;
        assignment.actualCost = actuals.cost;
        assignment.demurrageHours = actuals.demurrageHours;
        assignment.demurrageCost = actuals.demurrageCost;

        // Check for significant variance
        const variance = assignment.actualTons - assignment.plannedTons;
        const variancePercent = assignment.plannedTons > 0 ? (variance / assignment.plannedTons) * 100 : 0;

        // Create exception if variance exceeds threshold
        if (Math.abs(variancePercent) > 10) {
            await this.applyException(schedule.scheduleId, assignmentId, {
                type: 'OTHER',
                severity: Math.abs(variancePercent) > 20 ? 'HIGH' : 'MEDIUM',
                payload: {
                    reason: 'Significant variance from planned',
                    plannedTons: assignment.plannedTons,
                    actualTons: assignment.actualTons,
                    variancePercent
                }
            }, 'system');
        }

        // Update status
        if (actuals.completed) {
            assignment.status = 'COMPLETED';
        }

        // Update summary
        schedule.summary = this._calculateSummary(schedule.dayAssignments);
        await schedule.save();

        // Update traceability link
        await MonthlyToDailyLink.updateOne(
            { assignmentId },
            {
                actualTons: actuals.tons,
                variance,
                variancePercent,
                status: actuals.completed ? 'COMPLETED' : 'IN_PROGRESS'
            }
        );

        await auditService.log({
            action: 'ACTUALS_RECONCILED',
            resourceType: 'DailySchedule',
            resourceId: schedule.scheduleId,
            userId,
            details: { assignmentId, actuals, variance, variancePercent }
        });

        return { assignment, variance, variancePercent };
    }

    /**
     * Get exceptions for a schedule
     */
    async getExceptions(scheduleId, status = null) {
        const query = { scheduleId };
        if (status) query.status = status;
        return DailyException.find(query).sort({ reportedAt: -1 });
    }

    /**
     * Get all open exceptions
     */
    async getOpenExceptions(planId = null) {
        const query = { status: { $in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS'] } };
        if (planId) {
            const schedules = await DailySchedule.find({ planId }).select('scheduleId');
            query.scheduleId = { $in: schedules.map(s => s.scheduleId) };
        }
        return DailyException.find(query).sort({ severity: -1, reportedAt: -1 });
    }

    /**
     * Calculate exception impact
     */
    _calculateExceptionImpact(assignment, exceptionData) {
        const impact = {
            costDelta: 0,
            tonsDelta: 0,
            affectedPlants: [],
            affectedAssignments: [assignment.assignmentId],
            kpiImpact: { onTimeDelivery: 0, demurrageRisk: 0 }
        };

        if (exceptionData.type === 'DELAY') {
            const delayHours = exceptionData.payload?.impactEstimateHours || 12;
            impact.costDelta = assignment.plannedTons * 0.5 * (delayHours / 24); // Demurrage estimate
            impact.kpiImpact.onTimeDelivery = -5;
            impact.kpiImpact.demurrageRisk = +10;
        } else if (exceptionData.type === 'CANCEL') {
            impact.tonsDelta = -assignment.plannedTons;
            impact.kpiImpact.onTimeDelivery = -10;
        } else if (exceptionData.type === 'RAKE_SHORTAGE') {
            const shortfall = exceptionData.payload?.shortfall || 2;
            impact.tonsDelta = -shortfall * 6000; // Tons per rake
            impact.kpiImpact.onTimeDelivery = -3;
        }

        return impact;
    }

    /**
     * Calculate schedule summary
     */
    _calculateSummary(assignments) {
        return {
            totalPlannedTons: assignments.reduce((sum, a) => sum + (a.plannedTons || 0), 0),
            totalActualTons: assignments.reduce((sum, a) => sum + (a.actualTons || 0), 0),
            totalPlannedRakes: assignments.reduce((sum, a) => sum + (a.plannedRakes || 0), 0),
            totalActualRakes: assignments.reduce((sum, a) => sum + (a.actualRakes || 0), 0),
            assignmentCount: assignments.length,
            completedCount: assignments.filter(a => a.status === 'COMPLETED').length,
            delayedCount: assignments.filter(a => a.status === 'DELAYED').length,
            exceptionCount: assignments.filter(a => a.hasException).length
        };
    }

    /**
     * Create schedule version snapshot
     */
    async _createScheduleVersion(schedule, userId, changeType) {
        const lastVersion = await ScheduleVersion.findOne({ scheduleId: schedule.scheduleId }).sort({ versionNumber: -1 });
        const versionNumber = lastVersion ? lastVersion.versionNumber + 1 : 1;

        const version = new ScheduleVersion({
            versionId: `${schedule.scheduleId}-v${versionNumber}`,
            scheduleId: schedule.scheduleId,
            versionNumber,
            snapshot: {
                date: schedule.date,
                planId: schedule.planId,
                planVersionId: schedule.planVersionId,
                status: schedule.status,
                dayAssignments: schedule.dayAssignments,
                summary: schedule.summary
            },
            changedBy: userId,
            changeType
        });

        await version.save();
        return version;
    }
}

module.exports = new DailyOpsService();
