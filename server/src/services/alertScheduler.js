/**
 * Alert Scheduler
 * Periodic tasks for alert evaluation, escalation, and maintenance
 */

const alertService = require('./alertService');
const alertEvaluator = require('./alertEvaluator');
const emailService = require('./emailService');
const webhookService = require('./webhookService');

class AlertScheduler {
    constructor() {
        this.intervals = {
            evaluation: null,
            escalation: null,
            unsuppress: null,
            autoResolve: null
        };
        this.isRunning = false;
    }

    /**
     * Start all scheduled tasks
     */
    start(config = {}) {
        if (this.isRunning) {
            console.log('Alert scheduler already running');
            return;
        }

        const {
            evaluationInterval = 5 * 60 * 1000,      // 5 minutes
            escalationInterval = 60 * 1000,          // 1 minute
            unsuppressInterval = 60 * 1000,          // 1 minute
            autoResolveInterval = 60 * 60 * 1000,    // 1 hour
            staleThreshold = 24 * 60 * 60 * 1000     // 24 hours
        } = config;

        console.log('Starting alert scheduler...');

        // Evaluate rules periodically
        this.intervals.evaluation = setInterval(async () => {
            try {
                console.log('Running scheduled rule evaluation...');
                const results = await alertEvaluator.evaluateAllRules();
                const triggered = results.filter(r => r.triggered).length;
                console.log(`Rule evaluation complete: ${triggered} alerts triggered`);
            } catch (error) {
                console.error('Error in scheduled rule evaluation:', error);
            }
        }, evaluationInterval);

        // Process escalations
        this.intervals.escalation = setInterval(async () => {
            try {
                const results = await alertService.processEscalations();
                if (results.length > 0) {
                    console.log(`Processed ${results.length} alert escalations`);

                    // Send escalation notifications
                    for (const result of results) {
                        if (result.escalated) {
                            const AlertEvent = require('../models/AlertEvent');
                            const alert = await AlertEvent.findOne({ eventId: result.eventId });

                            if (alert && process.env.ALERT_EMAIL_ENABLED === 'true') {
                                const recipients = process.env.ALERT_EMAIL_RECIPIENTS?.split(',') || [];
                                if (recipients.length > 0) {
                                    emailService.sendEscalationNotification(alert, result.level, recipients).catch(err => {
                                        console.error('Failed to send escalation email:', err);
                                    });
                                }
                            }

                            if (alert) {
                                webhookService.sendEscalationToWebhooks(alert, result.level).catch(err => {
                                    console.error('Failed to send escalation to webhooks:', err);
                                });
                            }
                        }
                    }
                }
            } catch (error) {
                console.error('Error processing escalations:', error);
            }
        }, escalationInterval);

        // Unsuppress alerts
        this.intervals.unsuppress = setInterval(async () => {
            try {
                const count = await alertService.unsuppressAlerts();
                if (count > 0) {
                    console.log(`Unsuppressed ${count} alerts`);
                }
            } catch (error) {
                console.error('Error unsuppressing alerts:', error);
            }
        }, unsuppressInterval);

        // Auto-resolve stale alerts
        this.intervals.autoResolve = setInterval(async () => {
            try {
                const count = await alertService.autoResolveStaleAlerts(staleThreshold);
                if (count > 0) {
                    console.log(`Auto-resolved ${count} stale alerts`);
                }
            } catch (error) {
                console.error('Error auto-resolving alerts:', error);
            }
        }, autoResolveInterval);

        this.isRunning = true;
        console.log('Alert scheduler started successfully');
    }

    /**
     * Stop all scheduled tasks
     */
    stop() {
        if (!this.isRunning) {
            console.log('Alert scheduler not running');
            return;
        }

        console.log('Stopping alert scheduler...');

        Object.keys(this.intervals).forEach(key => {
            if (this.intervals[key]) {
                clearInterval(this.intervals[key]);
                this.intervals[key] = null;
            }
        });

        this.isRunning = false;
        console.log('Alert scheduler stopped');
    }

    /**
     * Get scheduler status
     */
    getStatus() {
        return {
            isRunning: this.isRunning,
            activeIntervals: Object.keys(this.intervals).filter(
                key => this.intervals[key] !== null
            )
        };
    }
}

module.exports = new AlertScheduler();
