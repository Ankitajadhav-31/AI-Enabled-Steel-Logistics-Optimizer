/**
 * Monthly Plans Routes
 * CRUD and workflow operations for monthly allocation plans
 */

const express = require('express');
const router = express.Router();
const MonthlyPlan = require('../models/MonthlyPlan');
const MonthlyPlanVersion = require('../models/MonthlyPlanVersion');
const monthlyPlanService = require('../services/monthlyPlanService');
const integrationService = require('../services/integrationService');

// GET /api/monthly-plans - List all monthly plans
router.get('/', async (req, res) => {
    try {
        const { status, from, to, limit = 50 } = req.query;
        const query = {};

        if (status) query.status = status;
        if (from || to) {
            query.periodStart = {};
            if (from) query.periodStart.$gte = new Date(from);
            if (to) query.periodStart.$lte = new Date(to);
        }

        const plans = await MonthlyPlan.find(query)
            .sort({ periodStart: -1 })
            .limit(parseInt(limit));

        res.json({ success: true, plans, count: plans.length });
    } catch (error) {
        console.error('Error fetching monthly plans:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/monthly-plans - Create new monthly plan
router.post('/', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const result = await monthlyPlanService.createPlan(req.body, userId);
        res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error('Error creating monthly plan:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/monthly-plans/:id - Get plan by ID
router.get('/:id', async (req, res) => {
    try {
        const plan = await MonthlyPlan.findOne({ planId: req.params.id });
        if (!plan) {
            return res.status(404).json({ success: false, error: 'Plan not found' });
        }

        // Get versions
        const versions = await MonthlyPlanVersion.find({ planId: req.params.id })
            .sort({ versionNumber: -1 });

        res.json({ success: true, plan, versions });
    } catch (error) {
        console.error('Error fetching monthly plan:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/monthly-plans/:id - Update plan
router.put('/:id', async (req, res) => {
    try {
        const plan = await MonthlyPlan.findOne({ planId: req.params.id });
        if (!plan) {
            return res.status(404).json({ success: false, error: 'Plan not found' });
        }

        if (!['DRAFT', 'SIMULATED'].includes(plan.status)) {
            return res.status(400).json({ success: false, error: 'Can only update DRAFT or SIMULATED plans' });
        }

        const allowedFields = ['name', 'tags', 'allocationLines'];
        for (const [key, value] of Object.entries(req.body)) {
            if (allowedFields.includes(key)) {
                plan[key] = value;
            }
        }

        if (req.body.allocationLines) {
            plan.kpiSummary.totalPlannedTons = req.body.allocationLines.reduce((sum, l) => sum + l.monthlyTons, 0);
            plan.kpiSummary.lastUpdated = new Date();
        }

        await plan.save();
        res.json({ success: true, plan });
    } catch (error) {
        console.error('Error updating monthly plan:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/monthly-plans/:id - Delete plan (only DRAFT)
router.delete('/:id', async (req, res) => {
    try {
        const plan = await MonthlyPlan.findOne({ planId: req.params.id });
        if (!plan) {
            return res.status(404).json({ success: false, error: 'Plan not found' });
        }

        if (plan.status !== 'DRAFT') {
            return res.status(400).json({ success: false, error: 'Can only delete DRAFT plans' });
        }

        await MonthlyPlan.deleteOne({ planId: req.params.id });
        await MonthlyPlanVersion.deleteMany({ planId: req.params.id });

        res.json({ success: true, message: 'Plan deleted' });
    } catch (error) {
        console.error('Error deleting monthly plan:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/monthly-plans/:id/kpis - Get KPIs for plan
router.get('/:id/kpis', async (req, res) => {
    try {
        const kpis = await monthlyPlanService.getKPIs(req.params.id);
        res.json({ success: true, kpis });
    } catch (error) {
        console.error('Error fetching KPIs:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/monthly-plans/:id/cost-impact - Get cost impact
router.get('/:id/cost-impact', async (req, res) => {
    try {
        const impact = await integrationService.getCostImpact(req.params.id);
        res.json({ success: true, impact });
    } catch (error) {
        console.error('Error fetching cost impact:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// === VERSION ROUTES ===

// POST /api/monthly-plans/:id/versions - Create new version
router.post('/:id/versions', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const { notes, parentVersionId } = req.body;

        const version = await monthlyPlanService.createVersion(
            req.params.id, userId, notes, parentVersionId
        );

        res.status(201).json({ success: true, version });
    } catch (error) {
        console.error('Error creating version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/monthly-plans/:id/versions - List versions
router.get('/:id/versions', async (req, res) => {
    try {
        const versions = await MonthlyPlanVersion.find({ planId: req.params.id })
            .sort({ versionNumber: -1 });
        res.json({ success: true, versions, count: versions.length });
    } catch (error) {
        console.error('Error fetching versions:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/monthly-plans/:id/versions/:versionId - Get version detail
router.get('/:id/versions/:versionId', async (req, res) => {
    try {
        const version = await MonthlyPlanVersion.findOne({ versionId: req.params.versionId });
        if (!version) {
            return res.status(404).json({ success: false, error: 'Version not found' });
        }
        res.json({ success: true, version });
    } catch (error) {
        console.error('Error fetching version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/monthly-plans/:id/versions/:versionId - Update version
router.put('/:id/versions/:versionId', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const version = await monthlyPlanService.updateVersion(
            req.params.versionId, req.body, userId
        );
        res.json({ success: true, version });
    } catch (error) {
        console.error('Error updating version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/monthly-plans/:id/versions/:versionId/simulate - Simulate version
router.post('/:id/versions/:versionId/simulate', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const version = await monthlyPlanService.simulateVersion(req.params.versionId, userId);
        res.json({ success: true, version });
    } catch (error) {
        console.error('Error simulating version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/monthly-plans/:id/versions/:versionId/submit - Submit for approval
router.post('/:id/versions/:versionId/submit', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const version = await monthlyPlanService.submitForApproval(req.params.versionId, userId);
        res.json({ success: true, version });
    } catch (error) {
        console.error('Error submitting version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/monthly-plans/:id/versions/:versionId/approve - Approve version
router.post('/:id/versions/:versionId/approve', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const { comment } = req.body;
        const version = await monthlyPlanService.approveVersion(req.params.versionId, userId, comment);
        res.json({ success: true, version });
    } catch (error) {
        console.error('Error approving version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/monthly-plans/:id/versions/:versionId/activate - Activate version
router.post('/:id/versions/:versionId/activate', async (req, res) => {
    try {
        const userId = req.user?.id || 'system';
        const result = await monthlyPlanService.activateVersion(req.params.versionId, userId);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error activating version:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
