/**
 * Email Test Routes
 * Test email service functionality
 */

const express = require('express');
const router = express.Router();
const emailService = require('../services/emailService');

/**
 * Test basic email sending
 */
router.post('/send-test', async (req, res) => {
    try {
        const { to, subject, message } = req.body;

        if (!to) {
            return res.status(400).json({
                success: false,
                error: 'Recipient email (to) is required'
            });
        }

        // Create a test alert object
        const testAlert = {
            eventId: 'test-' + Date.now(),
            type: 'PORT_CONGESTION',
            severity: 'CRITICAL',
            status: 'OPEN',
            title: subject || 'Test Email from Alert System',
            message: message || 'This is a test email to verify email service is working correctly.',
            payload: {
                testData: 'This is test payload data',
                timestamp: new Date().toISOString()
            },
            resourceId: 'TEST-RESOURCE',
            firstSeen: new Date(),
            count: 1
        };

        // Send test email
        const result = await emailService.sendAlertNotification(testAlert, to);

        if (result) {
            res.json({
                success: true,
                message: 'Test email sent successfully',
                messageId: result.messageId,
                previewUrl: result.previewUrl || null,
                recipient: to
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to send email. Check server logs for details.'
            });
        }
    } catch (error) {
        console.error('Error sending test email:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Test escalation email
 */
router.post('/send-escalation-test', async (req, res) => {
    try {
        const { to, level } = req.body;

        if (!to) {
            return res.status(400).json({
                success: false,
                error: 'Recipient email (to) is required'
            });
        }

        const testAlert = {
            eventId: 'escalation-test-' + Date.now(),
            type: 'PORT_CONGESTION',
            severity: 'CRITICAL',
            status: 'OPEN',
            title: 'Test Escalation Email',
            message: 'This is a test escalation email.',
            escalationState: {
                level: level || 2
            },
            firstSeen: new Date(),
            count: 5
        };

        const result = await emailService.sendEscalationNotification(
            testAlert,
            level || 2,
            to
        );

        if (result) {
            res.json({
                success: true,
                message: 'Test escalation email sent successfully',
                messageId: result.messageId,
                previewUrl: result.previewUrl || null,
                recipient: to,
                escalationLevel: level || 2
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to send escalation email'
            });
        }
    } catch (error) {
        console.error('Error sending escalation test email:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Test daily summary email
 */
router.post('/send-summary-test', async (req, res) => {
    try {
        const { to } = req.body;

        if (!to) {
            return res.status(400).json({
                success: false,
                error: 'Recipient email (to) is required'
            });
        }

        const testStats = {
            total: 25,
            byType: {
                PORT_CONGESTION: 10,
                PLANT_STOCK: 8,
                VESSEL_DELAY: 5,
                DEMURRAGE: 2
            },
            bySeverity: {
                CRITICAL: 5,
                WARN: 15,
                INFO: 5
            },
            byStatus: {
                OPEN: 10,
                ACKED: 8,
                RESOLVED: 7
            }
        };

        const result = await emailService.sendDailySummary(testStats, to);

        if (result) {
            res.json({
                success: true,
                message: 'Test daily summary email sent successfully',
                messageId: result.messageId,
                previewUrl: result.previewUrl || null,
                recipient: to
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to send daily summary email'
            });
        }
    } catch (error) {
        console.error('Error sending summary test email:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Check email service status
 */
router.get('/status', (req, res) => {
    try {
        const status = {
            initialized: emailService.initialized,
            service: process.env.EMAIL_SERVICE || 'test',
            mode: process.env.EMAIL_SERVICE ? 'production' : 'test',
            from: process.env.EMAIL_FROM || 'alerts@haldia-system.com'
        };

        res.json({
            success: true,
            status
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
