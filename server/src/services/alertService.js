/**
 * Alert Service
 * Core alert management with deduplication, escalation, and notification
 */

const AlertEvent = require('../models/AlertEvent');
const AlertRule = require('../models/AlertRule');
const { v4: uuidv4 } = require('uuid');
const notificationService = require('./notificationService');

class AlertService {
    constructor() {
        this.escalationIntervals = [
            5 * 60 * 1000,    // 5 minutes
            15 * 60 * 1000,   // 15 minutes
            60 * 60 * 1000    // 1 hour
        ];
    }

    /**
     * Generate alert key for deduplication
     */
    generateAlertKey(type, resourceId, planId = null) {
        const parts = [type, resourceId];
        if (planId) parts.push(planId);
        return parts.join(':');
    }

    /**
     * Fire an alert (with deduplication)
     */
    async fireAlert(alertData) {
        const {
            type,
            severity,
            title,
            message,
            payload = {},
            resourceId,
            planId = null,
            versionId = null,
            relatedRunId = null,
            metadata = {}
        } = alertData;

        // Generate alert key for deduplication
        const alertKey = this.generateAlertKey(type, resourceId, planId);

        // Check for existing open alert with same key
        let existingAlert = await AlertEvent.findOne({
            alertKey,
            status: { $in: ['OPEN', 'ACKED'] }
        });

        if (existingAlert) {
            // Update existing alert
            existingAlert.lastSeen = new Date();
            existingAlert.count += 1;
            existingAlert.payload = payload;
            existingAlert.metadata = { ...existingAlert.metadata, ...metadata };

            await existingAlert.save();
            return { alert: existingAlert, isNew: false };
        }

        // Create new alert
        const eventId = uuidv4();
        const newAlert = new AlertEvent({
            eventId,
            ruleId: metadata.ruleId || 'SYSTEM',
            alertKey,
            type,
            severity,
            title,
            message,
            payload,
            resourceId,
            planId,
            versionId,
            relatedRunId,
            metadata,
            escalationState: {
                level: 0,
                nextEscalationAt: new Date(Date.now() + this.escalationIntervals[0])
            }
        });

        await newAlert.save();

        // Send notifications for new alert
        try {
            await notificationService.sendNotifications(newAlert, 'new');
        } catch (error) {
            console.error('Error sending alert notifications:', error);
        }

        // Send email notification for critical alerts
        if (newAlert.severity === 'CRITICAL' && process.env.ALERT_EMAIL_ENABLED === 'true') {
            const recipients = process.env.ALERT_EMAIL_RECIPIENTS?.split(',') || [];
            if (recipients.length > 0) {
                emailService.sendAlertNotification(newAlert, recipients).catch(err => {
                    console.error('Failed to send alert email:', err);
                });
            }
        }

        // Send to webhooks
        webhookService.sendAlertToWebhooks(newAlert).catch(err => {
            console.error('Failed to send to webhooks:', err);
        });

        return { alert: newAlert, isNew: true };
    }

    /**
     * Acknowledge an alert
     */
    async acknowledgeAlert(eventId, userId) {
        const alert = await AlertEvent.findOne({ eventId });
        if (!alert) {
            throw new Error('Alert not found');
        }

        if (alert.status === 'RESOLVED') {
            throw new Error('Cannot acknowledge resolved alert');
        }

        alert.status = 'ACKED';
        alert.ackedAt = new Date();
        alert.ackedBy = userId;
        await alert.save();

        // Broadcast update via WebSocket
        alertWebSocket.broadcastAlertUpdate(alert);

        return alert;
    }

    /**
     * Resolve an alert
     */
    async resolveAlert(eventId, userId, resolution = null) {
        const alert = await AlertEvent.findOne({ eventId });
        if (!alert) {
            throw new Error('Alert not found');
        }

        alert.status = 'RESOLVED';
        alert.resolvedAt = new Date();
        alert.resolvedBy = userId;
        if (resolution) {
            alert.metadata.resolution = resolution;
        }
        await alert.save();

        // Broadcast resolution via WebSocket
        alertWebSocket.broadcastAlertResolved(alert);

        return alert;
    }

    /**
     * Suppress an alert for a duration
     */
    async suppressAlert(eventId, durationMs, userId) {
        const alert = await AlertEvent.findOne({ eventId });
        if (!alert) {
            throw new Error('Alert not found');
        }

        alert.status = 'SUPPRESSED';
        alert.suppressedUntil = new Date(Date.now() + durationMs);
        alert.metadata.suppressedBy = userId;
        await alert.save();

        return alert;
    }

    /**
     * Get open alerts with filters
     */
    async getOpenAlerts(filters = {}) {
        const query = { status: 'OPEN' };

        if (filters.type) query.type = filters.type;
        if (filters.severity) query.severity = filters.severity;
        if (filters.resourceId) query.resourceId = filters.resourceId;
        if (filters.planId) query.planId = filters.planId;

        return await AlertEvent.find(query)
            .sort({ severity: -1, firstSeen: -1 })
            .limit(filters.limit || 100);
    }

    /**
     * Get alert history
     */
    async getAlertHistory(filters = {}) {
        const query = {};

        if (filters.type) query.type = filters.type;
        if (filters.status) query.status = filters.status;
        if (filters.resourceId) query.resourceId = filters.resourceId;
        if (filters.planId) query.planId = filters.planId;

        if (filters.startDate || filters.endDate) {
            query.firstSeen = {};
            if (filters.startDate) query.firstSeen.$gte = new Date(filters.startDate);
            if (filters.endDate) query.firstSeen.$lte = new Date(filters.endDate);
        }

        return await AlertEvent.find(query)
            .sort({ firstSeen: -1 })
            .limit(filters.limit || 100);
    }

    /**
     * Get alert statistics
     */
    async getAlertStats(dateRange = {}) {
        const stats = await AlertEvent.getStats(dateRange);

        // Transform aggregation results
        const result = {
            byType: {},
            bySeverity: {},
            byStatus: {},
            total: 0,
            avgResolutionTime: 0
        };

        let totalResolutionTime = 0;
        let resolvedCount = 0;

        stats.forEach(stat => {
            const { type, severity, status } = stat._id;
            const count = stat.count;

            result.total += count;

            if (!result.byType[type]) result.byType[type] = 0;
            result.byType[type] += count;

            if (!result.bySeverity[severity]) result.bySeverity[severity] = 0;
            result.bySeverity[severity] += count;

            if (!result.byStatus[status]) result.byStatus[status] = 0;
            result.byStatus[status] += count;

            if (stat.avgResolutionTimeMs) {
                totalResolutionTime += stat.avgResolutionTimeMs * count;
                resolvedCount += count;
            }
        });

        if (resolvedCount > 0) {
            result.avgResolutionTime = Math.round(totalResolutionTime / resolvedCount);
        }

        return result;
    }

    /**
     * Process escalations (called by scheduler)
     */
    async processEscalations() {
        const now = new Date();
        const alertsToEscalate = await AlertEvent.find({
            status: 'OPEN',
            'escalationState.nextEscalationAt': { $lte: now }
        });

        const results = [];
        for (const alert of alertsToEscalate) {
            const currentLevel = alert.escalationState.level;
            const nextLevel = currentLevel + 1;

            if (nextLevel < this.escalationIntervals.length) {
                alert.escalationState.level = nextLevel;
                alert.escalationState.lastEscalatedAt = now;
                alert.escalationState.nextEscalationAt = new Date(
                    now.getTime() + this.escalationIntervals[nextLevel]
                );
                await alert.save();

                // Send escalation notifications
                try {
                    await notificationService.sendNotifications(alert, 'escalation');
                } catch (error) {
                    console.error('Error sending escalation notifications:', error);
                }

                results.push({
                    eventId: alert.eventId,
                    level: nextLevel,
                    escalated: true
                });
            } else {
                // Max escalation reached
                results.push({
                    eventId: alert.eventId,
                    level: currentLevel,
                    escalated: false,
                    maxReached: true
                });
            }
        }

        return results;
    }

    /**
     * Unsuppress alerts (called by scheduler)
     */
    async unsuppressAlerts() {
        const now = new Date();
        const result = await AlertEvent.updateMany(
            {
                status: 'SUPPRESSED',
                suppressedUntil: { $lte: now }
            },
            {
                $set: { status: 'OPEN' },
                $unset: { suppressedUntil: '' }
            }
        );

        return result.modifiedCount;
    }

    /**
     * Auto-resolve stale alerts
     */
    async autoResolveStaleAlerts(staleThresholdMs = 24 * 60 * 60 * 1000) {
        const threshold = new Date(Date.now() - staleThresholdMs);
        const result = await AlertEvent.updateMany(
            {
                status: { $in: ['OPEN', 'ACKED'] },
                lastSeen: { $lt: threshold }
            },
            {
                $set: {
                    status: 'RESOLVED',
                    resolvedAt: new Date(),
                    resolvedBy: 'SYSTEM_AUTO',
                    'metadata.autoResolved': true
                }
            }
        );

        return result.modifiedCount;
    }
}

module.exports = new AlertService();
