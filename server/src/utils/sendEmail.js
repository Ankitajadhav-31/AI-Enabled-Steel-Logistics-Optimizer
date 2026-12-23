/**
 * Email Utility for OTP and Notifications
 * Sends well-structured HTML emails
 */

const nodemailer = require('nodemailer');

/**
 * Create email transporter
 */
const createTransporter = () => {
    // Remove spaces from password if any
    const password = (process.env.APP_PASSWORD || process.env.EMAIL_PASSWORD || '').replace(/\s/g, '');

    console.log('Creating email transporter...');
    console.log('EMAIL_USER:', process.env.EMAIL_USER);
    console.log('Password length:', password.length);

    if (!process.env.EMAIL_USER || !password) {
        console.error('ERROR: Email credentials not configured!');
        console.error('EMAIL_USER:', process.env.EMAIL_USER ? 'SET' : 'NOT SET');
        console.error('PASSWORD:', password ? 'SET' : 'NOT SET');
    }

    return nodemailer.createTransport({
        service: 'Gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: password
        },
        tls: {
            rejectUnauthorized: false
        }
    });
};

/**
 * Generate OTP Email HTML Template - Minimalistic Design
 */
const generateOtpEmailHtml = (data) => {
    const { otp, firstName, type = 'password_reset' } = data;
    const otpString = otp.toString();

    const titles = {
        password_reset: 'Reset Your Password',
        email_verification: 'Verify Your Email',
        login_verification: 'Login Verification'
    };

    const messages = {
        password_reset: 'Use the code below to reset your password.',
        email_verification: 'Use the code below to verify your email.',
        login_verification: 'Use the code below to verify your login.'
    };

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${titles[type] || 'Verification Code'}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc;">
    <table role="presentation" style="width: 100%; border-collapse: collapse;">
        <tr>
            <td align="center" style="padding: 40px 20px;">
                <table role="presentation" style="width: 100%; max-width: 480px; border-collapse: collapse;">
                    <!-- Main Card -->
                    <tr>
                        <td style="background-color: #ffffff; padding: 48px 40px; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
                            <!-- Logo -->
                            <table role="presentation" style="width: 100%; margin-bottom: 32px;">
                                <tr>
                                    <td align="center">
                                        <span style="font-size: 28px;">🚢</span>
                                        <p style="color: #64748b; font-size: 14px; margin: 8px 0 0; font-weight: 500;">Steel Logistics</p>
                                    </td>
                                </tr>
                            </table>

                            <!-- Title -->
                            <h1 style="color: #1e293b; margin: 0 0 8px; font-size: 22px; font-weight: 600; text-align: center;">
                                ${titles[type] || 'Verification Code'}
                            </h1>

                            <!-- Message -->
                            <p style="color: #64748b; font-size: 15px; line-height: 1.5; margin: 0 0 32px; text-align: center;">
                                Hi ${firstName || 'there'}, ${messages[type] || 'use the code below.'}
                            </p>

                            <!-- OTP Code - Single Line -->
                            <table role="presentation" style="width: 100%; margin-bottom: 32px;">
                                <tr>
                                    <td align="center">
                                        <div style="background-color: #f1f5f9; border-radius: 8px; padding: 20px 24px; display: inline-block;">
                                            <span style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 32px; font-weight: 700; color: #3b82f6; letter-spacing: 8px;">
                                                ${otpString}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            </table>

                            <!-- Expiry -->
                            <p style="color: #94a3b8; font-size: 13px; margin: 0 0 24px; text-align: center;">
                                This code expires in 10 minutes
                            </p>

                            <!-- Divider -->
                            <div style="border-top: 1px solid #e2e8f0; margin: 24px 0;"></div>

                            <!-- Security Note -->
                            <p style="color: #94a3b8; font-size: 12px; margin: 0; text-align: center; line-height: 1.6;">
                                If you didn't request this code, you can safely ignore this email.
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding: 24px 0 0; text-align: center;">
                            <p style="color: #cbd5e1; font-size: 12px; margin: 0;">
                                © ${new Date().getFullYear()} Steel Logistics
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
  `;
};

/**
 * Send OTP Email
 * @param {Object} data - { email, otp, firstName, type }
 */
const sendOtpEmail = async (data) => {
    try {
        const transporter = createTransporter();

        const subjects = {
            password_reset: '🔐 Password Reset OTP - Steel Logistics',
            email_verification: '✉️ Verify Your Email - Steel Logistics',
            login_verification: '🔒 Login Verification - Steel Logistics'
        };

        const mailOptions = {
            from: `"Steel Logistics" <${process.env.EMAIL_USER || 'logisticsai0609@gmail.com'}>`,
            to: data.email,
            subject: subjects[data.type] || '🔐 Your Verification Code - Steel Logistics',
            html: generateOtpEmailHtml(data),
            text: `Your verification code is: ${data.otp}. This code is valid for 10 minutes. Do not share this code with anyone.`
        };

        const result = await transporter.sendMail(mailOptions);
        console.log(`✓ OTP email sent to ${data.email}: ${result.messageId}`);
        return result;
    } catch (error) {
        console.error('Failed to send OTP email:', error);
        throw error;
    }
};

/**
 * Send Generic Email
 * @param {Object} data - { email, subject, html, text }
 */
const sendEmail = async (data) => {
    try {
        const transporter = createTransporter();

        const mailOptions = {
            from: `"Steel Logistics" <${process.env.EMAIL_USER || 'logisticsai0609@gmail.com'}>`,
            to: data.email,
            subject: data.subject,
            html: data.html,
            text: data.text
        };

        const result = await transporter.sendMail(mailOptions);
        console.log(`✓ Email sent to ${data.email}: ${result.messageId}`);
        return result;
    } catch (error) {
        console.error('Failed to send email:', error);
        throw error;
    }
};

module.exports = {
    sendEmail,
    sendOtpEmail,
    generateOtpEmailHtml
};
