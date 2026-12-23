/**
 * Reconciliation API Routes
 */

const express = require('express');
const router = express.Router();
const reconcileService = require('../services/reconcileService');
const ExecutionRecord = require('../models/ExecutionRecord');
const PlannedActualMatch = require('../models/PlannedActualMatch');
const ReconciliationReport = require('../models/ReconciliationReport');
const DisputeRecord = require('../models/DisputeRecord');

// POST /api/reconcile/ingest - Ingest execution records
router.post('/ingest', async (req, res) => {
    try {
        const { records } = req.body;

        if (!records || !Array.isArray(records)) {
            return res.status(400).json({ success: false, error: 'Records array required' });
        }

        const result = await reconcileService.ingestExecutionRecords(records);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error ingesting records:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/reconcile/match - Trigger matching
router.post('/match', async (req, res) => {
    try {
        const { planId, versionId, runId, windowHours } = req.body;

        if (!planId || !versionId) {
            return res.status(400).json({ success: false, error: 'planId and versionId required' });
        }

        const matches = await reconcileService.matchPlannedToActual({
            planId, versionId, runId, windowHours
        });

        res.json({ success: true, matches, count: matches.length });
    } catch (error) {
        console.error('Error matching:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/reconcile/reports - List reports
router.get('/reports', async (req, res) => {
    try {
        const { planId, versionId, from, to, limit = 50 } = req.query;

        const query = {};
        if (planId) query.planId = planId;
        if (versionId) query.versionId = versionId;
        if (from || to) {
            query.createdAt = {};
            if (from) query.createdAt.$gte = new Date(from);
            if (to) query.createdAt.$lte = new Date(to);
        }

        const reports = await ReconciliationReport.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));

        res.json({ success: true, reports, count: reports.length });
    } catch (error) {
        console.error('Error fetching reports:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/reconcile/reports/:reportId - Get report detail
router.get('/reports/:reportId', async (req, res) => {
    try {
        const report = await ReconciliationReport.findOne({ reportId: req.params.reportId });

        if (!report) {
            return res.status(404).json({ success: false, error: 'Report not found' });
        }

        // Get associated matches
        const matchIds = report.entries.map(e => e.matchId);
        const matches = await PlannedActualMatch.find({ matchId: { $in: matchIds } });

        res.json({ success: true, report, matches });
    } catch (error) {
        console.error('Error fetching report:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/reconcile/reports/generate - Generate report
router.post('/reports/generate', async (req, res) => {
    try {
        const { planId, versionId, runId } = req.body;
        const generatedBy = req.user?.id || 'SYSTEM';

        const report = await reconcileService.generateReconciliationReport({
            planId, versionId, runId, generatedBy
        });

        res.json({ success: true, report });
    } catch (error) {
        console.error('Error generating report:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/reconcile/matches - List matches
router.get('/matches', async (req, res) => {
    try {
        const { planId, versionId, status, vesselId, limit = 50 } = req.query;

        const query = {};
        if (planId) query.planId = planId;
        if (versionId) query.versionId = versionId;
        if (status) query.status = status;
        if (vesselId) query.vesselId = vesselId;

        const matches = await PlannedActualMatch.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));

        res.json({ success: true, matches, count: matches.length });
    } catch (error) {
        console.error('Error fetching matches:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/reconcile/matches/:matchId - Get match detail
router.get('/matches/:matchId', async (req, res) => {
    try {
        const match = await PlannedActualMatch.findOne({ matchId: req.params.matchId });

        if (!match) {
            return res.status(404).json({ success: false, error: 'Match not found' });
        }

        // Get related execution records
        const records = await ExecutionRecord.find({
            vesselId: match.vesselId,
            voyageNo: match.voyageNo
        }).sort({ eventAt: 1 });

        // Get dispute if exists
        let dispute = null;
        if (match.disputeId) {
            dispute = await DisputeRecord.findOne({ disputeId: match.disputeId });
        }

        res.json({ success: true, match, executionRecords: records, dispute });
    } catch (error) {
        console.error('Error fetching match:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/reconcile/matches/:matchId/apply - Apply action
router.post('/matches/:matchId/apply', async (req, res) => {
    try {
        const { action, note } = req.body;
        const user = req.user?.id || 'SYSTEM';

        if (!['ACCEPT', 'DISPUTE', 'ADJUST'].includes(action)) {
            return res.status(400).json({ success: false, error: 'Invalid action' });
        }

        const match = await reconcileService.applyMatchAction(
            req.params.matchId, action, user, note
        );

        res.json({ success: true, match });
    } catch (error) {
        console.error('Error applying action:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/reconcile/matches/:matchId/recalc-demurrage - Recalculate demurrage
router.post('/matches/:matchId/recalc-demurrage', async (req, res) => {
    try {
        const { rateOverrideInr, freeDays } = req.body;

        const match = await reconcileService.recalcDemurrage(
            req.params.matchId, { rateOverrideInr, freeDays }
        );

        res.json({ success: true, match });
    } catch (error) {
        console.error('Error recalculating demurrage:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/reconcile/kpis - Get KPIs
router.get('/kpis', async (req, res) => {
    try {
        const { planId, versionId, startDate, endDate } = req.query;

        const kpis = await reconcileService.getKPIs({
            planId, versionId, startDate, endDate
        });

        res.json({ success: true, kpis });
    } catch (error) {
        console.error('Error fetching KPIs:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/reconcile/execution-records - List execution records
router.get('/execution-records', async (req, res) => {
    try {
        const { vesselId, portCode, source, from, to, limit = 100 } = req.query;

        const query = {};
        if (vesselId) query.vesselId = vesselId;
        if (portCode) query.portCode = portCode;
        if (source) query.source = source;
        if (from || to) {
            query.eventAt = {};
            if (from) query.eventAt.$gte = new Date(from);
            if (to) query.eventAt.$lte = new Date(to);
        }

        const records = await ExecutionRecord.find(query)
            .sort({ eventAt: -1 })
            .limit(parseInt(limit));

        res.json({ success: true, records, count: records.length });
    } catch (error) {
        console.error('Error fetching execution records:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/reconcile/disputes - List disputes
router.get('/disputes', async (req, res) => {
    try {
        const { status, matchId, limit = 50 } = req.query;

        const query = {};
        if (status) query.status = status;
        if (matchId) query.matchId = matchId;

        const disputes = await DisputeRecord.find(query)
            .sort({ raisedAt: -1 })
            .limit(parseInt(limit));

        res.json({ success: true, disputes, count: disputes.length });
    } catch (error) {
        console.error('Error fetching disputes:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/reconcile/disputes/:disputeId/resolve - Resolve dispute
router.post('/disputes/:disputeId/resolve', async (req, res) => {
    try {
        const { resolution, acceptedAmount } = req.body;
        const user = req.user?.id || 'SYSTEM';

        const dispute = await DisputeRecord.findOne({ disputeId: req.params.disputeId });
        if (!dispute) {
            return res.status(404).json({ success: false, error: 'Dispute not found' });
        }

        dispute.status = 'RESOLVED';
        dispute.resolution = resolution;
        dispute.acceptedAmount = acceptedAmount;
        dispute.resolvedBy = user;
        dispute.resolvedAt = new Date();

        await dispute.save();

        // Update match status
        await PlannedActualMatch.updateOne(
            { matchId: dispute.matchId },
            { status: 'RECONCILED', reconciledBy: user, reconciledAt: new Date() }
        );

        res.json({ success: true, dispute });
    } catch (error) {
        console.error('Error resolving dispute:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
