/**
 * Notification Service
 * Handles email, WebSocket, and SMS notifications for alerts
 */

const emailService = require('./emailService');

class NotificationService {
    constructor() {
        this.socketIO = null;
        this.notificationChannels = {
            email: true,
            websocket: true,
            sms: false  // Future implementation
        };
    }

    /**
     * Initialize notification service with Socket.IO
     */
    initialize(io) {
        this.socketIO = io;
        console.log('✓ Notification service initialized with WebSocket support');
    }

    /**
     * Send notifications for an alert
     */
    async sendNotifications(alert, eventType = 'new', options = {}) {
        const notifications = [];

        try {
            // Get notification recipients
            const recipients = await this.getRecipients(alert, eventType);

            // Send email notification
            if (this.notificationChannels.email && recipients.email.length > 0) {
                const emailResult = await this.sendEmailNotification(
                    alert,
                    eventType,
                    recipients.email
                );
                if (emailResult) {
                    notifications.push({ channel: 'email', success: true, messageId: emailResult.messageId });
                }
            }

            // Send WebSocket notification
            if (this.notificationChannels.websocket && this.socketIO) {
                this.sendWebSocketNotification(alert, eventType, recipients.users);
                notifications.push({ channel: 'websocket', success: true });
            }

            // Send SMS notification (future)
            if (this.notificationChannels.sms && recipients.phone.length > 0) {
                // TODO: Implement SMS service
                notifications.push({ channel: 'sms', success: false, reason: 'Not implemented' });
            }

            return notifications;
        } catch (error) {
            console.error('Error sending notifications:', error);
            return notifications;
        }
    }

    /**
     * Send email notification
     */
    async sendEmailNotification(alert, eventType, recipients) {
        try {
            if (eventType === 'escalation') {
                const level = alert.escalationState?.level || 0;
                return await emailService.sendEscalationNotification(alert, level, recipients);
            } else {
                return await emailService.sendAlertNotification(alert, recipients);
            }
        } catch (error) {
            console.error('Error sending email notification:', error);
            return null;
        }
    }

    /**
     * Send WebSocket notification
     */
    sendWebSocketNotification(alert, eventType, userIds = []) {
        if (!this.socketIO) return;

        const notification = {
            type: 'alert',
            eventType,
            alert: {
                eventId: alert.eventId,
                type: alert.type,
                severity: alert.severity,
                status: alert.status,
                title: alert.title,
                message: alert.message,
                resourceId: alert.resourceId,
                planId: alert.planId,
                firstSeen: alert.firstSeen,
                count: alert.count
            },
            timestamp: new Date()
        };

        // Broadcast to all connected clients
        this.socketIO.emit('alert:notification', notification);

        // Send to specific users if provided
        if (userIds.length > 0) {
            userIds.forEach(userId => {
                this.socketIO.to(`user:${userId}`).emit('alert:notification', notification);
            });
        }

        console.log(`✓ WebSocket notification sent for alert ${alert.eventId}`);
    }

    /**
     * Get notification recipients based on alert and event type
     */
    async getRecipients(alert, eventType) {
        const recipients = {
            email: [],
            phone: [],
            users: []
        };

        try {
            // Get recipients based on alert severity and type
            const User = require('../models/User');

            // For CRITICAL alerts, notify all admins
            if (alert.severity === 'CRITICAL') {
                const admins = await User.find({ role: 'admin', isActive: true });
                recipients.email = admins.map(u => u.email).filter(Boolean);
                recipients.users = admins.map(u => u._id.toString());
            }
            // For WARN alerts, notify managers and admins
            else if (alert.severity === 'WARN') {
                const managers = await User.find({
                    role: { $in: ['admin', 'manager'] },
                    isActive: true
                });
                recipients.email = managers.map(u => u.email).filter(Boolean);
                recipients.users = managers.map(u => u._id.toString());
            }
            // For INFO alerts, only WebSocket notifications
            else {
                const users = await User.find({ isActive: true });
                recipients.users = users.map(u => u._id.toString());
            }

            // Add escalation recipients
            if (eventType === 'escalation') {
                const escalationLevel = alert.escalationState?.level || 0;
                if (escalationLevel >= 2) {
                    // Escalate to all admins
                    const allAdmins = await User.find({ role: 'admin', isActive: true });
                    const adminEmails = allAdmins.map(u => u.email).filter(Boolean);
                    recipients.email = [...new Set([...recipients.email, ...adminEmails])];
                }
            }

            // Get phone numbers for SMS (future)
            if (recipients.users.length > 0) {
                const usersWithPhone = await User.find({
                    _id: { $in: recipients.users },
                    phone: { $exists: true, $ne: null }
                });
                recipients.phone = usersWithPhone.map(u => u.phone).filter(Boolean);
            }

        } catch (error) {
            console.error('Error getting recipients:', error);
            // Fallback to environment variable
            if (process.env.ALERT_EMAIL_RECIPIENTS) {
                recipients.email = process.env.ALERT_EMAIL_RECIPIENTS.split(',');
            }
        }

        return recipients;
    }

    /**
     * Send daily summary to all managers and admins
     */
    async sendDailySummary(stats) {
        try {
            const User = require('../models/User');
            const managers = await User.find({
                role: { $in: ['admin', 'manager'] },
                isActive: true
            });

            const recipients = managers.map(u => u.email).filter(Boolean);

            if (recipients.length > 0) {
                await emailService.sendDailySummary(stats, recipients);
                console.log(`✓ Daily summary sent to ${recipients.length} recipients`);
            }
        } catch (error) {
            console.error('Error sending daily summary:', error);
        }
    }

    /**
     * Enable/disable notification channel
     */
    setChannelStatus(channel, enabled) {
        if (this.notificationChannels.hasOwnProperty(channel)) {
            this.notificationChannels[channel] = enabled;
            console.log(`Notification channel '${channel}' ${enabled ? 'enabled' : 'disabled'}`);
        }
    }

    /**
     * Get notification channel status
     */
    getChannelStatus() {
        return { ...this.notificationChannels };
    }
}

module.exports = new NotificationService();
