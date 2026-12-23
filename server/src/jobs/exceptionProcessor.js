/**
 * Exception Processor Job
 * Processes daily exceptions and applies priority escalations
 */

const DailyException = require('../models/DailyException');
const DailySchedule = require('../models/DailySchedule');
const integrationService = require('../services/integrationService');
const schedulerService = require('../services/schedulerService');
const logger = require('../config/logger');

class ExceptionProcessor {
    constructor() {
        this.escalationThresholds = {
            DELAY: { hours: 24, escalateTo: 'HIGH' },
            RAKE_SHORTAGE: { hours: 12, escalateTo: 'CRITICAL' },
            BERTH_CONFLICT: { hours: 6, escalateTo: 'HIGH' }
        };
        this.autoSwapEnabled = process.env.AUTO_SWAP_ENABLED === 'true';
    }

    /**
     * Process all open exceptions
     */
    async processOpenExceptions() {
        try {
            const openExceptions = await DailyException.find({
                status: { $in: ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS'] }
            }).sort({ severity: -1, reportedAt: 1 });

            logger.info(`[ExceptionProcessor] Processing ${openExceptions.length} open exceptions`);

            for (const exception of openExceptions) {
                await this.processException(exception);
            }

            logger.info('[ExceptionProcessor] Processing complete');
        } catch (error) {
            logger.error('[ExceptionProcessor] Error processing exceptions:', error);
        }
    }

    /**
     * Process a single exception
     */
    async processException(exception) {
        try {
            // Check for escalation
            const shouldEscalate = await this.checkEscalation(exception);
            if (shouldEscalate) {
                await this.escalateException(exception);
            }

            // Check for auto-swap opportunities
            if (this.autoSwapEnabled && exception.type === 'RAKE_SHORTAGE') {
                await this.attemptAutoSwap(exception);
            }

            // Trigger integration service for monthly impact
            await integrationService.processException(exception.exceptionId);

        } catch (error) {
            logger.error(`[ExceptionProcessor] Error processing exception ${exception.exceptionId}:`, error);
        }
    }

    /**
     * Check if exception should be escalated
     */
    async checkEscalation(exception) {
        if (exception.status === 'ESCALATED') return false;

        const threshold = this.escalationThresholds[exception.type];
        if (!threshold) return false;

        const hoursSinceReported = (Date.now() - new Date(exception.reportedAt).getTime()) / (1000 * 60 * 60);

        return hoursSinceReported > threshold.hours;
    }

    /**
     * Escalate an exception
     */
    async escalateException(exception) {
        const threshold = this.escalationThresholds[exception.type];

        exception.status = 'ESCALATED';
        exception.severity = threshold.escalateTo;
        exception.escalatedAt = new Date();
        exception.escalationReason = `Auto-escalated after ${threshold.hours} hours`;

        await exception.save();

        logger.info(`[ExceptionProcessor] Escalated exception ${exception.exceptionId} to ${threshold.escalateTo}`);

        // TODO: Send notification
        // notificationService.notifyEscalation(exception);
    }

    /**
     * Attempt auto-swap for rake shortage
     */
    async attemptAutoSwap(exception) {
        try {
            // Get contingency suggestions
            const suggestions = await schedulerService.suggestContingencies(exception.assignmentId);

            // Find a low-risk auto-applicable option
            const autoOption = suggestions.suggestions?.find(s => s.autoApplicable && s.risk === 'LOW');

            if (autoOption) {
                logger.info(`[ExceptionProcessor] Auto-applying ${autoOption.action} for ${exception.exceptionId}`);

                // Get schedule and apply
                const schedule = await DailySchedule.findOne({ scheduleId: exception.scheduleId });
                if (schedule) {
                    const assignment = schedule.dayAssignments.find(a => a.assignmentId === exception.assignmentId);
                    if (assignment) {
                        assignment.contingencyApplied = autoOption.action;
                        assignment.reason = `Auto-applied: ${autoOption.description}`;
                        await schedule.save();

                        // Mark exception as auto-resolved
                        exception.status = 'AUTO_RESOLVED';
                        exception.resolvedAt = new Date();
                        exception.resolvedBy = 'auto_system';
                        exception.resolutionAction = autoOption.action;
                        exception.resolutionNotes = `Auto-applied contingency: ${autoOption.action}`;
                        await exception.save();

                        logger.info(`[ExceptionProcessor] Auto-resolved exception ${exception.exceptionId}`);
                    }
                }
            }
        } catch (error) {
            logger.error(`[ExceptionProcessor] Error in auto-swap for ${exception.exceptionId}:`, error);
        }
    }

    /**
     * Get exception statistics
     */
    async getStats() {
        const stats = await DailyException.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);

        const byType = await DailyException.aggregate([
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 },
                    avgResolutionHours: {
                        $avg: {
                            $cond: [
                                { $ne: ['$resolvedAt', null] },
                                { $divide: [{ $subtract: ['$resolvedAt', '$reportedAt'] }, 3600000] },
                                null
                            ]
                        }
                    }
                }
            }
        ]);

        return {
            byStatus: stats.reduce((acc, s) => ({ ...acc, [s._id]: s.count }), {}),
            byType: byType.reduce((acc, t) => ({ ...acc, [t._id]: { count: t.count, avgResolutionHours: t.avgResolutionHours } }), {}),
            timestamp: new Date()
        };
    }
}

module.exports = new ExceptionProcessor();
