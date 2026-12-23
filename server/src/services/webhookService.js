/**
 * Webhook Service
 * Send alert notifications to external webhooks
 */

const axios = require('axios');

class WebhookService {
    constructor() {
        this.webhooks = new Map();
        this.retryAttempts = 3;
        this.retryDelay = 1000; // 1 second
    }

    /**
     * Register a webhook
     */
    registerWebhook(id, config) {
        this.webhooks.set(id, {
            id,
            url: config.url,
            method: config.method || 'POST',
            headers: config.headers || {},
            enabled: config.enabled !== false,
            filters: config.filters || {},
            createdAt: new Date()
        });
        console.log(`✓ Webhook registered: ${id} -> ${config.url}`);
    }

    /**
     * Unregister a webhook
     */
    unregisterWebhook(id) {
        const removed = this.webhooks.delete(id);
        if (removed) {
            console.log(`✓ Webhook unregistered: ${id}`);
        }
        return removed;
    }

    /**
     * Get all webhooks
     */
    getWebhooks() {
        return Array.from(this.webhooks.values());
    }

    /**
     * Send alert to webhooks
     */
    async sendAlertToWebhooks(alert) {
        const webhooks = Array.from(this.webhooks.values()).filter(w => w.enabled);

        if (webhooks.length === 0) {
            return [];
        }

        const results = [];
        for (const webhook of webhooks) {
            // Check if alert matches webhook filters
            if (!this.matchesFilters(alert, webhook.filters)) {
                continue;
            }

            try {
                const result = await this.sendToWebhook(webhook, alert);
                results.push({
                    webhookId: webhook.id,
                    success: true,
                    result
                });
            } catch (error) {
                console.error(`Failed to send to webhook ${webhook.id}:`, error.message);
                results.push({
                    webhookId: webhook.id,
                    success: false,
                    error: error.message
                });
            }
        }

        return results;
    }

    /**
     * Send to individual webhook with retry
     */
    async sendToWebhook(webhook, alert, attempt = 1) {
        try {
            const payload = this.formatPayload(alert, webhook);

            const response = await axios({
                method: webhook.method,
                url: webhook.url,
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'Haldia-Alert-System/1.0',
                    ...webhook.headers
                },
                data: payload,
                timeout: 10000 // 10 seconds
            });

            console.log(`✓ Webhook sent: ${webhook.id} (${response.status})`);
            return {
                status: response.status,
                data: response.data
            };
        } catch (error) {
            if (attempt < this.retryAttempts) {
                console.log(`Retrying webhook ${webhook.id} (attempt ${attempt + 1}/${this.retryAttempts})`);
                await this.delay(this.retryDelay * attempt);
                return this.sendToWebhook(webhook, alert, attempt + 1);
            }
            throw error;
        }
    }

    /**
     * Format payload for webhook
     */
    formatPayload(alert, webhook) {
        // Standard payload format
        const payload = {
            event: 'alert.new',
            timestamp: new Date().toISOString(),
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
                lastSeen: alert.lastSeen,
                count: alert.count,
                payload: alert.payload,
                escalationLevel: alert.escalationState?.level || 0
            }
        };

        // Add webhook-specific metadata
        payload.webhook = {
            id: webhook.id,
            sentAt: new Date().toISOString()
        };

        return payload;
    }

    /**
     * Check if alert matches webhook filters
     */
    matchesFilters(alert, filters) {
        if (!filters || Object.keys(filters).length === 0) {
            return true;
        }

        // Check severity filter
        if (filters.severities && !filters.severities.includes(alert.severity)) {
            return false;
        }

        // Check type filter
        if (filters.types && !filters.types.includes(alert.type)) {
            return false;
        }

        // Check status filter
        if (filters.statuses && !filters.statuses.includes(alert.status)) {
            return false;
        }

        return true;
    }

    /**
     * Send escalation notification to webhooks
     */
    async sendEscalationToWebhooks(alert, level) {
        const webhooks = Array.from(this.webhooks.values()).filter(w => w.enabled);

        const results = [];
        for (const webhook of webhooks) {
            if (!this.matchesFilters(alert, webhook.filters)) {
                continue;
            }

            try {
                const payload = {
                    event: 'alert.escalated',
                    timestamp: new Date().toISOString(),
                    alert: {
                        eventId: alert.eventId,
                        type: alert.type,
                        severity: alert.severity,
                        title: alert.title,
                        message: alert.message,
                        escalationLevel: level
                    }
                };

                const response = await axios({
                    method: webhook.method,
                    url: webhook.url,
                    headers: {
                        'Content-Type': 'application/json',
                        ...webhook.headers
                    },
                    data: payload,
                    timeout: 10000
                });

                results.push({
                    webhookId: webhook.id,
                    success: true,
                    status: response.status
                });
            } catch (error) {
                results.push({
                    webhookId: webhook.id,
                    success: false,
                    error: error.message
                });
            }
        }

        return results;
    }

    /**
     * Test webhook
     */
    async testWebhook(webhookId) {
        const webhook = this.webhooks.get(webhookId);
        if (!webhook) {
            throw new Error('Webhook not found');
        }

        const testPayload = {
            event: 'webhook.test',
            timestamp: new Date().toISOString(),
            message: 'This is a test webhook from Haldia Alert System'
        };

        try {
            const response = await axios({
                method: webhook.method,
                url: webhook.url,
                headers: {
                    'Content-Type': 'application/json',
                    ...webhook.headers
                },
                data: testPayload,
                timeout: 10000
            });

            return {
                success: true,
                status: response.status,
                data: response.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Delay helper
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Load webhooks from configuration
     */
    loadWebhooksFromConfig(config) {
        if (!config || !Array.isArray(config)) {
            return;
        }

        config.forEach(webhookConfig => {
            if (webhookConfig.id && webhookConfig.url) {
                this.registerWebhook(webhookConfig.id, webhookConfig);
            }
        });

        console.log(`✓ Loaded ${config.length} webhooks from configuration`);
    }
}

module.exports = new WebhookService();
