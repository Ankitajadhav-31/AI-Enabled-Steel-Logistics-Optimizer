/**
 * Webhook Management Routes
 */

const express = require('express');
const router = express.Router();
const webhookService = require('../services/webhookService');

// Get all webhooks
router.get('/', (req, res) => {
    try {
        const webhooks = webhookService.getWebhooks();
        res.json({ success: true, webhooks, count: webhooks.length });
    } catch (error) {
        console.error('Error fetching webhooks:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Register new webhook
router.post('/', (req, res) => {
    try {
        const { id, url, method, headers, enabled, filters } = req.body;

        if (!id || !url) {
            return res.status(400).json({
                success: false,
                error: 'id and url are required'
            });
        }

        webhookService.registerWebhook(id, {
            url,
            method,
            headers,
            enabled,
            filters
        });

        res.json({ success: true, message: 'Webhook registered' });
    } catch (error) {
        console.error('Error registering webhook:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Unregister webhook
router.delete('/:id', (req, res) => {
    try {
        const removed = webhookService.unregisterWebhook(req.params.id);

        if (!removed) {
            return res.status(404).json({
                success: false,
                error: 'Webhook not found'
            });
        }

        res.json({ success: true, message: 'Webhook unregistered' });
    } catch (error) {
        console.error('Error unregistering webhook:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Test webhook
router.post('/:id/test', async (req, res) => {
    try {
        const result = await webhookService.testWebhook(req.params.id);
        res.json({ success: true, result });
    } catch (error) {
        console.error('Error testing webhook:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
