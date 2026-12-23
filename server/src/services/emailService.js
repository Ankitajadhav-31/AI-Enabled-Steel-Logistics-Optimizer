/**
 * Email Service
 * Send email notifications for alerts
 */

const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        this.transporter = null;
        this.initialized = false;
    }

    /**
     * Initialize email service
     */
    async initialize() {
        try {
            // Remove spaces from password
            const password = (process.env.APP_PASSWORD || process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS || '').replace(/\s/g, '');

            console.log('Initializing email service...');
            console.log('EMAIL_USER:', process.env.EMAIL_USER);
            console.log('Password length:', password.length);

            // Create transporter based on environment
            if (process.env.EMAIL_SERVICE === 'gmail') {
                this.transporter = nodemailer.createTransport({
                    service: 'Gmail',
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: password
                    },
                    tls: {
                        rejectUnauthorized: false
                    }
                });
            } else if (process.env.EMAIL_SERVICE === 'smtp') {
                this.transporter = nodemailer.createTransport({
                    host: process.env.SMTP_HOST,
                    port: process.env.SMTP_PORT || 587,
                    secure: process.env.SMTP_SECURE === 'true',
                    auth: {
                        user: process.env.SMTP_USER,
                        pass: process.env.SMTP_PASSWORD
                    },
                    tls: {
                        rejectUnauthorized: false // Accept self-signed certificates
                    }
                });
            } else {
                // Development mode - use ethereal email
                const testAccount = await nodemailer.createTestAccount();
                this.transporter = nodemailer.createTransport({
                    host: 'smtp.ethereal.email',
                    port: 587,
                    secure: false,
                    auth: {
                        user: testAccount.user,
                        pass: testAccount.pass
                    },
                    tls: {
                        rejectUnauthorized: false
                    }
                });
                console.log('✓ Email service initialized (TEST MODE)');
                console.log(`  Preview emails at: https://ethereal.email`);
            }

            this.initialized = true;
            console.log('✓ Email service initialized');
        } catch (error) {
            console.error('Failed to initialize email service:', error);
            this.initialized = false;
        }
    }

    /**
     * Send alert notification email
     */
    async sendAlertNotification(alert, recipients) {
        if (!this.initialized) {
            console.warn('Email service not initialized, skipping notification');
            return null;
        }

        try {
            const subject = `[${alert.severity}] ${alert.title}`;
            const html = this.generateAlertEmailHTML(alert);

            const mailOptions = {
                from: process.env.EMAIL_FROM || 'alerts@haldia-system.com',
                to: Array.isArray(recipients) ? recipients.join(',') : recipients,
                subject,
                html
            };

            const info = await this.transporter.sendMail(mailOptions);

            console.log(`✓ Alert email sent: ${info.messageId}`);
            if (process.env.NODE_ENV === 'development') {
                console.log(`  Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
            }

            return info;
        } catch (error) {
            console.error('Error sending alert email:', error);
            return null;
        }
    }

    /**
     * Generate HTML email for alert
     */
    generateAlertEmailHTML(alert) {
        const severityColors = {
            CRITICAL: '#dc2626',
            WARN: '#f59e0b',
            INFO: '#3b82f6'
        };

        const color = severityColors[alert.severity] || '#6b7280';

        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Alert Notification</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: ${color}; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0; font-size: 24px;">${alert.severity} Alert</h1>
    </div>
    
    <div style="background-color: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
        <h2 style="margin-top: 0; color: ${color};">${alert.title}</h2>
        
        <p style="font-size: 16px; margin: 15px 0;">${alert.message}</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse;">
                <tr>
                    <td style="padding: 8px 0; font-weight: bold; width: 120px;">Alert Type:</td>
                    <td style="padding: 8px 0;">${alert.type.replace(/_/g, ' ')}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; font-weight: bold;">Severity:</td>
                    <td style="padding: 8px 0;"><span style="background-color: ${color}; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px;">${alert.severity}</span></td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; font-weight: bold;">Status:</td>
                    <td style="padding: 8px 0;">${alert.status}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; font-weight: bold;">First Seen:</td>
                    <td style="padding: 8px 0;">${new Date(alert.firstSeen).toLocaleString()}</td>
                </tr>
                ${alert.count > 1 ? `
                <tr>
                    <td style="padding: 8px 0; font-weight: bold;">Occurrences:</td>
                    <td style="padding: 8px 0;">${alert.count}</td>
                </tr>
                ` : ''}
                ${alert.resourceId ? `
                <tr>
                    <td style="padding: 8px 0; font-weight: bold;">Resource:</td>
                    <td style="padding: 8px 0;">${alert.resourceId}</td>
                </tr>
                ` : ''}
            </table>
        </div>
        
        ${alert.payload && Object.keys(alert.payload).length > 0 ? `
        <div style="background-color: white; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <h3 style="margin-top: 0; font-size: 16px;">Additional Details:</h3>
            <pre style="background-color: #f3f4f6; padding: 10px; border-radius: 4px; overflow-x: auto; font-size: 12px;">${JSON.stringify(alert.payload, null, 2)}</pre>
        </div>
        ` : ''}
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center;">
            <a href="${process.env.APP_URL || 'http://localhost:3000'}/admin/alerts" 
               style="display: inline-block; background-color: ${color}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                View in Dashboard
            </a>
        </div>
    </div>
    
    <div style="margin-top: 20px; text-align: center; color: #6b7280; font-size: 12px;">
        <p>This is an automated alert from Haldia Planning System</p>
        <p>Event ID: ${alert.eventId}</p>
    </div>
</body>
</html>
        `;
    }

    /**
     * Send alert escalation notification
     */
    async sendEscalationNotification(alert, level, recipients) {
        if (!this.initialized) return null;

        try {
            const subject = `[ESCALATION Level ${level}] ${alert.title}`;
            const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Alert Escalation</title>
</head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0;">⚠️ Alert Escalation - Level ${level}</h1>
    </div>
    
    <div style="background-color: #fef2f2; padding: 20px; border: 2px solid #dc2626; border-top: none; border-radius: 0 0 8px 8px;">
        <p style="font-size: 16px; margin-top: 0;">This alert has been escalated to level ${level} and requires immediate attention.</p>
        
        <h2 style="color: #dc2626;">${alert.title}</h2>
        <p>${alert.message}</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <p><strong>Alert Type:</strong> ${alert.type.replace(/_/g, ' ')}</p>
            <p><strong>Severity:</strong> ${alert.severity}</p>
            <p><strong>First Seen:</strong> ${new Date(alert.firstSeen).toLocaleString()}</p>
            <p><strong>Occurrences:</strong> ${alert.count}</p>
        </div>
        
        <div style="text-align: center; margin-top: 30px;">
            <a href="${process.env.APP_URL || 'http://localhost:3000'}/admin/alerts" 
               style="display: inline-block; background-color: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                Take Action Now
            </a>
        </div>
    </div>
</body>
</html>
            `;

            const mailOptions = {
                from: process.env.EMAIL_FROM || 'alerts@haldia-system.com',
                to: Array.isArray(recipients) ? recipients.join(',') : recipients,
                subject,
                html,
                priority: 'high'
            };

            const info = await this.transporter.sendMail(mailOptions);
            console.log(`✓ Escalation email sent: ${info.messageId}`);
            return info;
        } catch (error) {
            console.error('Error sending escalation email:', error);
            return null;
        }
    }

    /**
     * Send daily alert summary
     */
    async sendDailySummary(stats, recipients) {
        if (!this.initialized) return null;

        try {
            const subject = `Daily Alert Summary - ${new Date().toLocaleDateString()}`;
            const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Daily Alert Summary</title>
</head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #3b82f6; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0;">Daily Alert Summary</h1>
        <p style="margin: 5px 0 0 0;">${new Date().toLocaleDateString()}</p>
    </div>
    
    <div style="background-color: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
        <h2>Overview</h2>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 20px 0;">
            <div style="background-color: white; padding: 15px; border-radius: 6px; text-align: center;">
                <div style="font-size: 32px; font-weight: bold; color: #3b82f6;">${stats.total}</div>
                <div style="color: #6b7280;">Total Alerts</div>
            </div>
            <div style="background-color: white; padding: 15px; border-radius: 6px; text-align: center;">
                <div style="font-size: 32px; font-weight: bold; color: #dc2626;">${stats.bySeverity?.CRITICAL || 0}</div>
                <div style="color: #6b7280;">Critical</div>
            </div>
        </div>
        
        <h3>By Type</h3>
        <div style="background-color: white; padding: 15px; border-radius: 6px;">
            ${Object.entries(stats.byType || {}).map(([type, count]) => `
                <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
                    <span>${type.replace(/_/g, ' ')}</span>
                    <strong>${count}</strong>
                </div>
            `).join('')}
        </div>
        
        <div style="text-align: center; margin-top: 30px;">
            <a href="${process.env.APP_URL || 'http://localhost:3000'}/admin/alerts" 
               style="display: inline-block; background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                View Full Report
            </a>
        </div>
    </div>
</body>
</html>
            `;

            const mailOptions = {
                from: process.env.EMAIL_FROM || 'alerts@haldia-system.com',
                to: Array.isArray(recipients) ? recipients.join(',') : recipients,
                subject,
                html
            };

            const info = await this.transporter.sendMail(mailOptions);
            console.log(`✓ Daily summary email sent: ${info.messageId}`);
            return info;
        } catch (error) {
            console.error('Error sending daily summary:', error);
            return null;
        }
    }
}

module.exports = new EmailService();
