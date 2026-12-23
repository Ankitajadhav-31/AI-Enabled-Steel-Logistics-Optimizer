/**
 * Scheduler Service
 * Expands monthly allocations to daily schedules
 */

const MonthlyPlan = require('../models/MonthlyPlan');
const MonthlyPlanVersion = require('../models/MonthlyPlanVersion');
const DailySchedule = require('../models/DailySchedule');
const MonthlyToDailyLink = require('../models/MonthlyToDailyLink');
const ScheduleVersion = require('../models/ScheduleVersion');
const auditService = require('./auditService');
const logger = require('../config/logger');

class SchedulerService {
    constructor() {
        // Default constraints
        this.defaultRakeCapacity = 6000; // tons per rake
        this.defaultBerthSlots = 4;
        this.defaultUnloadRate = 25000; // tons per day
    }

    /**
     * Expand monthly plan to daily schedules
     * @param {string} planVersionId - Version to expand
     * @param {number} horizonDays - Number of days to generate
     * @param {string} mode - 'GREEDY' or 'SOLVER'
     */
    async expandMonthlyToDaily(planVersionId, horizonDays = 14, mode = 'GREEDY', userId = 'system') {
        const version = await MonthlyPlanVersion.findOne({ versionId: planVersionId });
        if (!version) throw new Error('Version not found');

        const plan = await MonthlyPlan.findOne({ planId: version.planId });
        if (!plan) throw new Error('Plan not found');

        const startDate = new Date(plan.periodStart);
        const endDate = new Date(plan.periodEnd);
        const actualHorizon = Math.min(horizonDays, Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)));

        logger.info(`[Scheduler] Expanding ${planVersionId} for ${actualHorizon} days, mode: ${mode}`);

        const schedules = [];
        const links = [];
        const allocationLines = version.snapshot.allocationLines;

        // Calculate daily allocation targets
        const dailyTargets = this._calculateDailyTargets(allocationLines, actualHorizon);

        // Generate schedules for each day
        for (let day = 0; day < actualHorizon; day++) {
            const date = new Date(startDate);
            date.setDate(date.getDate() + day);
            const dateStr = date.toISOString().split('T')[0];

            const schedule = await this._generateDaySchedule(
                plan.planId,
                planVersionId,
                date,
                dailyTargets,
                allocationLines,
                mode,
                userId
            );

            schedules.push(schedule);

            // Create traceability links
            for (const assignment of schedule.dayAssignments) {
                if (assignment.monthlyLineId) {
                    const link = new MonthlyToDailyLink({
                        linkId: `LINK-${assignment.assignmentId}`,
                        monthlyPlanId: plan.planId,
                        monthlyVersionId: planVersionId,
                        monthlyLineId: assignment.monthlyLineId,
                        scheduleId: schedule.scheduleId,
                        assignmentId: assignment.assignmentId,
                        date,
                        allocatedTons: assignment.plannedTons,
                        plannedTons: assignment.plannedTons,
                        status: 'PLANNED'
                    });
                    links.push(link);
                }
            }
        }

        // Save all links
        if (links.length > 0) {
            await MonthlyToDailyLink.insertMany(links, { ordered: false }).catch(e => {
                logger.warn('[Scheduler] Some links already exist:', e.message);
            });
        }

        await auditService.log({
            action: 'SCHEDULE_EXPANDED',
            resourceType: 'MonthlyPlanVersion',
            resourceId: planVersionId,
            userId,
            details: { horizonDays: actualHorizon, schedulesCreated: schedules.length, mode }
        });

        return {
            planId: plan.planId,
            versionId: planVersionId,
            horizonDays: actualHorizon,
            schedulesCreated: schedules.length,
            schedules: schedules.map(s => ({ scheduleId: s.scheduleId, date: s.date, assignmentCount: s.dayAssignments.length }))
        };
    }

    /**
     * Calculate daily allocation targets from monthly totals
     */
    _calculateDailyTargets(allocationLines, days) {
        const targets = {};
        for (const line of allocationLines) {
            const dailyTons = Math.round(line.monthlyTons / 28); // Approximate monthly days
            targets[line.lineId] = {
                plantId: line.plantId,
                portPreference: line.portPreference,
                dailyTons,
                priority: line.priority,
                qualitySpec: line.qualitySpec,
                remainingTons: line.monthlyTons
            };
        }
        return targets;
    }

    /**
     * Generate schedule for a single day
     */
    async _generateDaySchedule(planId, planVersionId, date, dailyTargets, allocationLines, mode, userId) {
        const dateStr = date.toISOString().split('T')[0];
        const scheduleId = `SCHED-${dateStr.replace(/-/g, '')}`;

        // Check if schedule already exists
        let schedule = await DailySchedule.findOne({ scheduleId });
        if (schedule) {
            logger.info(`[Scheduler] Schedule ${scheduleId} already exists, updating`);
        } else {
            schedule = new DailySchedule({
                scheduleId,
                planId,
                planVersionId,
                date,
                generatedBy: 'system',
                status: 'DRAFT',
                dayAssignments: [],
                generationMode: mode
            });
        }

        // Generate assignments using greedy heuristic
        const assignments = mode === 'GREEDY'
            ? this._greedyAssignment(date, dailyTargets, allocationLines)
            : await this._solverAssignment(date, dailyTargets, allocationLines);

        schedule.dayAssignments = assignments;
        schedule.summary = this._calculateSummary(assignments);
        schedule.generationLog.push({
            timestamp: new Date(),
            action: 'GENERATED',
            details: `Generated ${assignments.length} assignments using ${mode} mode`
        });

        await schedule.save();

        // Create version snapshot
        await this._createScheduleVersion(schedule, userId, 'INITIAL');

        return schedule;
    }

    /**
     * Greedy assignment algorithm
     */
    _greedyAssignment(date, dailyTargets, allocationLines) {
        const assignments = [];
        let assignmentCounter = 1;
        const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');

        // Sort by priority
        const sortedLines = [...allocationLines].sort((a, b) => a.priority - b.priority);

        for (const line of sortedLines) {
            const target = dailyTargets[line.lineId];
            if (!target || target.remainingTons <= 0) continue;

            // Determine tons for this day (simplified)
            const dailyTons = Math.min(target.dailyTons, target.remainingTons);
            if (dailyTons <= 0) continue;

            // Calculate rakes needed
            const rakesNeeded = Math.ceil(dailyTons / this.defaultRakeCapacity);

            // Create assignment
            const assignmentId = `A-${dateStr}-${String(assignmentCounter++).padStart(2, '0')}`;
            const port = line.portPreference[0];

            assignments.push({
                assignmentId,
                vesselId: `VESSEL-${line.plantId.substring(0, 3)}-${dateStr}`,
                voyageNo: `V${dateStr}-${assignmentCounter}`,
                portCode: port,
                eta: new Date(date.getTime() + 6 * 60 * 60 * 1000), // 6 AM
                berthWindowStart: new Date(date.getTime() + 8 * 60 * 60 * 1000), // 8 AM
                berthWindowEnd: new Date(date.getTime() + 20 * 60 * 60 * 1000), // 8 PM
                plannedTons: dailyTons,
                plannedRakes: rakesNeeded,
                assignedRakes: rakesNeeded,
                status: 'SCHEDULED',
                monthlyLineId: line.lineId,
                monthlyPlanId: line.planId
            });

            // Update remaining
            target.remainingTons -= dailyTons;
        }

        return assignments;
    }

    /**
     * Solver-backed assignment (calls optimizer)
     */
    async _solverAssignment(date, dailyTargets, allocationLines) {
        // For now, fall back to greedy
        // In production, this would call the Python optimizer
        logger.info('[Scheduler] Solver mode - falling back to greedy for now');
        return this._greedyAssignment(date, dailyTargets, allocationLines);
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

    /**
     * Suggest contingencies for a delayed/problematic assignment
     */
    async suggestContingencies(assignmentId) {
        // Find the assignment
        const schedule = await DailySchedule.findOne({ 'dayAssignments.assignmentId': assignmentId });
        if (!schedule) throw new Error('Assignment not found');

        const assignment = schedule.dayAssignments.find(a => a.assignmentId === assignmentId);
        if (!assignment) throw new Error('Assignment not found');

        const suggestions = [];

        // WAIT option
        suggestions.push({
            action: 'WAIT',
            description: 'Wait for current situation to resolve',
            costDelta: assignment.plannedTons * 0.5, // Demurrage estimate
            kpiDelta: { onTimeDelivery: -5, demurrageRisk: +10 },
            risk: 'LOW',
            autoApplicable: true
        });

        // DIVERT option
        const alternatePort = assignment.portCode === 'PARADIP' ? 'HALDIA' : 'PARADIP';
        suggestions.push({
            action: 'DIVERT',
            description: `Divert to ${alternatePort}`,
            newPort: alternatePort,
            costDelta: assignment.plannedTons * 2, // Additional freight
            kpiDelta: { onTimeDelivery: -2, demurrageRisk: -15 },
            risk: 'MEDIUM',
            autoApplicable: false
        });

        // TRANSHIP option
        suggestions.push({
            action: 'TRANSHIP',
            description: 'Tranship via lighter vessels',
            costDelta: assignment.plannedTons * 3,
            kpiDelta: { onTimeDelivery: -8, demurrageRisk: -20 },
            risk: 'HIGH',
            autoApplicable: false
        });

        // RESHUFFLE option
        suggestions.push({
            action: 'RESHUFFLE',
            description: 'Reshuffle rake assignments across days',
            costDelta: assignment.plannedTons * 0.2,
            kpiDelta: { onTimeDelivery: -1, demurrageRisk: +5 },
            risk: 'LOW',
            autoApplicable: true
        });

        // Sort by cost delta
        suggestions.sort((a, b) => a.costDelta - b.costDelta);

        return {
            assignmentId,
            currentStatus: assignment.status,
            suggestions
        };
    }

    /**
     * Preview expansion without persisting
     */
    async previewExpansion(planVersionId, horizonDays = 14) {
        const version = await MonthlyPlanVersion.findOne({ versionId: planVersionId });
        if (!version) throw new Error('Version not found');

        const plan = await MonthlyPlan.findOne({ planId: version.planId });
        if (!plan) throw new Error('Plan not found');

        const startDate = new Date(plan.periodStart);
        const allocationLines = version.snapshot.allocationLines;
        const dailyTargets = this._calculateDailyTargets(allocationLines, horizonDays);

        const preview = [];
        for (let day = 0; day < horizonDays; day++) {
            const date = new Date(startDate);
            date.setDate(date.getDate() + day);

            const assignments = this._greedyAssignment(date, dailyTargets, allocationLines);
            preview.push({
                date: date.toISOString().split('T')[0],
                assignmentCount: assignments.length,
                totalTons: assignments.reduce((sum, a) => sum + a.plannedTons, 0),
                totalRakes: assignments.reduce((sum, a) => sum + a.plannedRakes, 0),
                assignments: assignments.map(a => ({
                    portCode: a.portCode,
                    plannedTons: a.plannedTons,
                    plannedRakes: a.plannedRakes
                }))
            });
        }

        return {
            planId: plan.planId,
            versionId: planVersionId,
            horizonDays,
            preview,
            totalTons: preview.reduce((sum, d) => sum + d.totalTons, 0),
            totalRakes: preview.reduce((sum, d) => sum + d.totalRakes, 0)
        };
    }

    /**
     * Rebuild schedules for a date range (admin)
     */
    async rebuildSchedules(planVersionId, startDate, endDate, userId) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24));

        // Delete existing schedules in range
        await DailySchedule.deleteMany({
            planVersionId,
            date: { $gte: start, $lte: end }
        });

        // Delete existing links
        await MonthlyToDailyLink.deleteMany({
            monthlyVersionId: planVersionId,
            date: { $gte: start, $lte: end }
        });

        // Re-expand
        return this.expandMonthlyToDaily(planVersionId, days, 'GREEDY', userId);
    }
}

module.exports = new SchedulerService();
