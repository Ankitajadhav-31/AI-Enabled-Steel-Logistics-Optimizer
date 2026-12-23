/**
 * Business Rules Routes
 * CRUD, versioning, simulation, evaluation
 */

const express = require('express');
const router = express.Router();
const businessRuleService = require('../services/businessRuleService');
const ruleEvaluator = require('../services/ruleEvaluator');

// GET /api/rules - List all rules
router.get('/', async (req, res) => {
    try {
        const { type, scope, enabled, tags } = req.query;
        const filters = {};

        if (type) filters.type = type;
        if (scope) filters.scope = scope;
        if (enabled !== undefined) filters.enabled = enabled === 'true';
        if (tags) filters.tags = tags.split(',');

        const rules = await businessRuleService.getRules(filters);
        res.json({ success: true, rules, count: rules.length });
    } catch (error) {
        console.error('Error fetching rules:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rules - Create new rule
router.post('/', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const result = await businessRuleService.createRule(req.body, userId);
        res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error('Error creating rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rules/:ruleId - Get rule by ID
router.get('/:ruleId', async (req, res) => {
    try {
        const result = await businessRuleService.getRule(req.params.ruleId);
        if (!result) {
            return res.status(404).json({ success: false, error: 'Rule not found' });
        }
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error fetching rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/rules/:ruleId - Update rule
router.put('/:ruleId', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const rule = await businessRuleService.updateRule(req.params.ruleId, req.body, userId);
        res.json({ success: true, rule });
    } catch (error) {
        console.error('Error updating rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/rules/:ruleId - Delete rule
router.delete('/:ruleId', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        await businessRuleService.deleteRule(req.params.ruleId, userId);
        res.json({ success: true, message: 'Rule deleted' });
    } catch (error) {
        console.error('Error deleting rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rules/:ruleId/enable - Enable rule
router.post('/:ruleId/enable', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const rule = await businessRuleService.updateRule(req.params.ruleId, { enabled: true }, userId);
        res.json({ success: true, rule });
    } catch (error) {
        console.error('Error enabling rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rules/:ruleId/disable - Disable rule
router.post('/:ruleId/disable', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const rule = await businessRuleService.deactivateRule(req.params.ruleId, userId);
        res.json({ success: true, rule });
    } catch (error) {
        console.error('Error disabling rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// === VERSION ROUTES ===

// GET /api/rules/:ruleId/versions - List versions
router.get('/:ruleId/versions', async (req, res) => {
    try {
        const versions = await businessRuleService.getVersions(req.params.ruleId);
        res.json({ success: true, versions, count: versions.length });
    } catch (error) {
        console.error('Error fetching versions:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rules/:ruleId/versions - Create new version
router.post('/:ruleId/versions', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const version = await businessRuleService.createVersion(req.params.ruleId, req.body, userId);
        res.status(201).json({ success: true, version });
    } catch (error) {
        console.error('Error creating version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rules/:ruleId/versions/:versionId/activate - Activate version
router.post('/:ruleId/versions/:versionId/activate', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const result = await businessRuleService.activateVersion(
            req.params.ruleId,
            req.params.versionId,
            userId
        );
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error activating version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// === SIMULATION & EVALUATION ===

// POST /api/rules/:ruleId/simulate - Simulate rule
router.post('/:ruleId/simulate', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const { contextType, contextId, contextPayload } = req.body;

        const result = await businessRuleService.simulate(
            req.params.ruleId,
            contextType,
            contextId,
            contextPayload,
            userId
        );

        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error simulating rule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rules/evaluate - Evaluate multiple rules
router.post('/evaluate', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const { rules, context } = req.body;

        if (!rules || !Array.isArray(rules)) {
            return res.status(400).json({ success: false, error: 'rules array required' });
        }

        const results = await businessRuleService.evaluateRules(rules, context, userId);

        // Separate matched and unmatched
        const matched = results.filter(r => r.result?.matched);
        const unmatched = results.filter(r => !r.result?.matched);

        res.json({
            success: true,
            results,
            summary: {
                total: results.length,
                matched: matched.length,
                unmatched: unmatched.length,
                blockers: matched.filter(r => r.enforcement === 'HARD').length
            }
        });
    } catch (error) {
        console.error('Error evaluating rules:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/rules/validate-expression - Validate DSL expression
router.post('/validate-expression', async (req, res) => {
    try {
        const { expression } = req.body;
        const validation = ruleEvaluator.validateExpression(expression);
        res.json({ success: true, ...validation });
    } catch (error) {
        console.error('Error validating expression:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// === OVERRIDE ===

// POST /api/rules/:ruleId/override - Create temporary override
router.post('/:ruleId/override', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const { contextId, reason, allowUntilMinutes } = req.body;

        if (!contextId || !reason) {
            return res.status(400).json({ success: false, error: 'contextId and reason required' });
        }

        const result = await businessRuleService.createOverride(
            req.params.ruleId,
            contextId,
            userId,
            reason,
            allowUntilMinutes || 60
        );

        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error creating override:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// === LOGS & AUDIT ===

// GET /api/rules/:ruleId/logs - Get evaluation logs
router.get('/:ruleId/logs', async (req, res) => {
    try {
        const { limit = 100 } = req.query;
        const logs = await businessRuleService.getEvaluationLogs(req.params.ruleId, parseInt(limit));
        res.json({ success: true, logs, count: logs.length });
    } catch (error) {
        console.error('Error fetching logs:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/rules/:ruleId/audit - Get audit trail
router.get('/:ruleId/audit', async (req, res) => {
    try {
        const { limit = 100 } = req.query;
        const audit = await businessRuleService.getAuditTrail(req.params.ruleId, parseInt(limit));
        res.json({ success: true, audit, count: audit.length });
    } catch (error) {
        console.error('Error fetching audit:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
