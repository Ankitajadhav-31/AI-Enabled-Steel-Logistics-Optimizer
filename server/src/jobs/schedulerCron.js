/**
 * Scheduler Cron Job
 * Nightly re-evaluation of schedules for near-future horizon
 */

const cron = require('node-cron');
const MonthlyPlan = require('../models/MonthlyPlan');
const DailySchedule = require('../models/DailySchedule');
const schedulerService = require('../services/schedulerService');
const integrationService = require('../services/integrationService');
const logger = require('../config/logger');

class SchedulerCron {
    constructor() {
        this.horizonDays = parseInt(process.env.SCHEDULER_HORIZON_DAYS) || 7;
        this.enabled = process.env.SCHEDULER_CRON_ENABLED !== 'false';
    }

    /**
     * Initialize cron jobs
     */
    init() {
        if (!this.enabled) {
            logger.info('[SchedulerCron] Cron jobs disabled');
            return;
        }

        // Run nightly at 2 AM
        cron.schedule('0 2 * * *', async () => {
            logger.info('[SchedulerCron] Starting nightly schedule re-evaluation');
            await this.runNightlyEvaluation();
        });

        // Run hourly exception check
        cron.schedule('0 * * * *', async () => {
            logger.info('[SchedulerCron] Running hourly exception check');
            await this.checkExceptionThresholds();
        });

        logger.info('[SchedulerCron] Cron jobs initialized');
    }

    /**
     * Nightly re-evaluation of schedules
     */
    async runNightlyEvaluation() {
        try {
            // Get all active monthly plans
            const activePlans = await MonthlyPlan.find({ status: 'ACTIVE' });

            for (const plan of activePlans) {
                logger.info(`[SchedulerCron] Re-evaluating plan ${plan.planId}`);

                // Check if we need to regenerate schedules
                const today = new Date();
                const endDate = new Date(plan.periodEnd);

                if (today > endDate) {
                    logger.info(`[SchedulerCron] Plan ${plan.planId} period ended, skipping`);
                    continue;
                }

                // Get schedules for next horizon days
                const horizonEnd = new Date(today.getTime() + this.horizonDays * 24 * 60 * 60 * 1000);
                const existingSchedules = await DailySchedule.find({
                    planId: plan.planId,
                    date: { $gte: today, $lte: horizonEnd }
                });

                // Check for missing days
                const existingDates = new Set(existingSchedules.map(s => s.date.toISOString().split('T')[0]));
                const missingDays = [];

                for (let d = new Date(today); d <= horizonEnd; d.setDate(d.getDate() + 1)) {
                    const dateStr = d.toISOString().split('T')[0];
                    if (!existingDates.has(dateStr)) {
                        missingDays.push(dateStr);
                    }
                }

                if (missingDays.length > 0) {
                    logger.info(`[SchedulerCron] Found ${missingDays.length} missing days for ${plan.planId}`);

                    // Expand for missing days
                    await schedulerService.expandMonthlyToDaily(
                        plan.versionPointer,
                        this.horizonDays,
                        'GREEDY',
                        'scheduler_cron'
                    );
                }

                // Update monthly KPIs
                await integrationService.updateMonthlyKPIs(plan.planId);
            }

            logger.info('[SchedulerCron] Nightly evaluation complete');
        } catch (error) {
            logger.error('[SchedulerCron] Error in nightly evaluation:', error);
        }
    }

    /**
     * Check exception thresholds and trigger auto-reallocation
     */
    async checkExceptionThresholds() {
        try {
            const activePlans = await MonthlyPlan.find({ status: 'ACTIVE' });

            for (const plan of activePlans) {
                const checkResult = await integrationService.checkReallocationNeeded(plan.planId);

                if (checkResult.needed) {
                    logger.info(`[SchedulerCron] Reallocation needed for ${plan.planId}: ${checkResult.reasons.join(', ')}`);

                    // Auto-propose reallocation
                    const proposal = await integrationService.proposeReallocation(plan.planId);

                    if (proposal.proposed) {
                        logger.info(`[SchedulerCron] Auto-proposed reallocation: ${proposal.versionId}`);

                        // TODO: Send notification to planners
                        // notificationService.notifyPlanners(plan.planId, proposal);
                    }
                }
            }
        } catch (error) {
            logger.error('[SchedulerCron] Error checking exception thresholds:', error);
        }
    }

    /**
     * Manual trigger for testing
     */
    async triggerManual() {
        logger.info('[SchedulerCron] Manual trigger initiated');
        await this.runNightlyEvaluation();
        await this.checkExceptionThresholds();
        logger.info('[SchedulerCron] Manual trigger complete');
    }
}

module.exports = new SchedulerCron();
