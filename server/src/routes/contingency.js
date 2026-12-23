/**
 * Contingency Handling API Routes
 * 
 * Endpoints for creating, running, and managing contingency options
 */

const express = require('express');
const router = express.Router();
const contingencyService = require('../services/contingencyService');
const ContingencySet = require('../models/ContingencySet');
const ContingencyOption = require('../models/ContingencyOption');
const { protect, authorize } = require('../middleware/auth');
const logger = require('../config/logger');
const path = require('path');
const fs = require('fs');

// All routes require authentication
router.use(protect);

/**
 * @route   POST /api/contingency/trigger
 * @desc    Create contingency set from trigger event
 * @access  Private (Planner, Admin)
 */
router.post('/trigger', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const {
            triggerEvent,
            basePlanSnapshot,
            baseCostBreakdown,
            policy,
            maxCandidates,
            topK
        } = req.body;

        if (!triggerEvent || !triggerEvent.vesselId) {
            return res.status(400).json({
                success: false,
                error: 'triggerEvent with vesselId is required'
            });
        }

        // Load defaults from seed if not provided
        let planSnapshot = basePlanSnapshot;
        let costBreakdown = baseCostBreakdown;

        if (!planSnapshot) {
            const seedPath = path.join(__dirname, '..', 'seed-data', 'basePlanSnapshot.json');
            if (fs.existsSync(seedPath)) {
                planSnapshot = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            }
        }

        if (!costBreakdown) {
            const seedPath = path.join(__dirname, '..', 'seed-data', 'baseCostBreakdown.json');
            if (fs.existsSync(seedPath)) {
                costBreakdown = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            }
        }

        const result = await contingencyService.createContingencySet(
            triggerEvent,
            planSnapshot,
            costBreakdown,
            policy || {},
            {
                maxCandidates: maxCandidates || 50,
                createdBy: req.user?.email || 'system'
            }
        );

        logger.info(`Created contingency set ${result.set.setId} with ${result.options.length} options`);

        res.json({
            success: true,
            setId: result.set.setId,
            status: result.set.status,
            optionCount: result.options.length,
            bestOption: result.set.resultSummary?.bestOption,
            options: result.options.slice(0, topK || 10).map(o => ({
                optionId: o.optionId,
                type: o.type,
                name: o.name,
                rank: o.rank,
                costDeltaInr: o.fastEstimate?.costDeltaInr,
                costDeltaPercent: o.fastEstimate?.costDeltaPercent,
                etaDeltaHours: o.fastEstimate?.etaChange?.deltaHours,
                riskScore: o.fastEstimate?.riskScore,
                policyViolations: o.policyViolations
            }))
        });
    } catch (err) {
        logger.error('Error creating contingency set:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/contingency/sets/:setId/full-run
 * @desc    Run full optimizer for top-K candidates
 * @access  Private (Planner, Admin)
 */
router.post('/sets/:setId/full-run', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const { setId } = req.params;
        const { topK = 5, timeoutMs } = req.body;

        logger.info(`Starting full optimization for ${setId}, topK=${topK}`);

        // Start async execution
        contingencyService.runFullOptimization(setId, topK, {
            user: req.user?.email || 'system',
            timeoutMs
        }).catch(err => {
            logger.error(`Full run failed for ${setId}:`, err);
        });

        res.json({
            success: true,
            message: 'Full optimization started',
            setId,
            topK
        });
    } catch (err) {
        logger.error('Error starting full run:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/contingency/sets/:setId
 * @desc    Get contingency set with all options
 * @access  Private
 */
router.get('/sets/:setId', async (req, res) => {
    try {
        const result = await contingencyService.getContingencySet(req.params.setId);

        if (!result) {
            return res.status(404).json({ success: false, error: 'Contingency set not found' });
        }

        res.json({
            success: true,
            set: {
                setId: result.set.setId,
                name: result.set.name,
                status: result.set.status,
                triggerEvent: result.set.triggerEvent,
                progress: result.set.progress,
                resultSummary: result.set.resultSummary,
                createdAt: result.set.createdAt,
                completedAt: result.set.completedAt
            },
            options: result.options.map(o => ({
                optionId: o.optionId,
                type: o.type,
                name: o.name,
                description: o.description,
                params: o.params,
                rank: o.rank,
                score: o.score,
                fastEstimate: o.fastEstimate,
                fullEstimate: o.fullEstimate,
                waterfall: o.waterfall,
                status: o.status,
                policyViolations: o.policyViolations,
                implementationActions: o.implementationActions,
                approvalsRequired: o.approvalsRequired
            }))
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/contingency/sets/list
 * @desc    List all contingency sets
 * @access  Private
 */
router.get('/sets/list', async (req, res) => {
    try {
        const sets = await ContingencySet.find()
            .sort({ createdAt: -1 })
            .limit(50)
            .select('setId name status triggerEvent progress resultSummary createdAt')
            .exec();

        res.json({ success: true, sets });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});


/**
 * @route   GET /api/contingency/options/:optionId
 * @desc    Get single option details
 * @access  Private
 */
router.get('/options/:optionId', async (req, res) => {
    try {
        const option = await ContingencyOption.findOne({ optionId: req.params.optionId }).exec();

        if (!option) {
            return res.status(404).json({ success: false, error: 'Option not found' });
        }

        res.json({ success: true, option });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/contingency/options/:optionId/apply
 * @desc    Apply selected option
 * @access  Private (Planner, Admin)
 */
router.post('/options/:optionId/apply', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const { notes } = req.body;
        const user = req.user?.email || 'system';

        const option = await contingencyService.applyOption(
            req.params.optionId,
            user,
            notes
        );

        logger.info(`Option ${option.optionId} applied by ${user}`);

        res.json({
            success: true,
            message: 'Option applied successfully',
            option: {
                optionId: option.optionId,
                type: option.type,
                status: option.status,
                appliedBy: option.appliedBy,
                appliedAt: option.appliedAt
            }
        });
    } catch (err) {
        logger.error('Error applying option:', err);
        res.status(400).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/contingency/options/:optionId/approve
 * @desc    Approve an option (for required approvals)
 * @access  Private (Senior Planner, Admin)
 */
router.post('/options/:optionId/approve', authorize('senior-planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const { role, notes } = req.body;
        const user = req.user?.email || 'system';

        const option = await ContingencyOption.findOne({ optionId: req.params.optionId }).exec();
        if (!option) {
            return res.status(404).json({ success: false, error: 'Option not found' });
        }

        // Find and update the approval
        const approval = option.approvalsRequired.find(a => a.role === role && !a.approved);
        if (!approval) {
            return res.status(400).json({ success: false, error: `No pending approval for role: ${role}` });
        }

        approval.approved = true;
        approval.approvedBy = user;
        approval.approvedAt = new Date();
        await option.save();

        await contingencyService.writeAudit(user, 'APPROVAL_GRANTED', {
            optionId: option.optionId,
            setId: option.setId,
            role
        }, notes);

        res.json({
            success: true,
            message: 'Approval granted',
            pendingApprovals: option.approvalsRequired.filter(a => !a.approved).length
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/contingency/options/:optionId/reject
 * @desc    Reject an option
 * @access  Private (Planner, Admin)
 */
router.post('/options/:optionId/reject', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const { reason } = req.body;
        const user = req.user?.email || 'system';

        const option = await ContingencyOption.findOne({ optionId: req.params.optionId }).exec();
        if (!option) {
            return res.status(404).json({ success: false, error: 'Option not found' });
        }

        option.status = 'REJECTED';
        option.rejectedBy = user;
        option.rejectedAt = new Date();
        option.rejectionReason = reason;
        await option.save();

        await contingencyService.writeAudit(user, 'OPTION_REJECTED', {
            optionId: option.optionId,
            setId: option.setId,
            reason
        });

        res.json({ success: true, message: 'Option rejected' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/contingency/sets/:setId/export/csv
 * @desc    Export contingency set to CSV
 * @access  Private
 */
router.get('/sets/:setId/export/csv', async (req, res) => {
    try {
        const csv = await contingencyService.exportToCSV(req.params.setId);

        await contingencyService.writeAudit(
            req.user?.email || 'system',
            'EXPORT_CSV',
            { setId: req.params.setId }
        );

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=contingency_${req.params.setId}.csv`);
        res.send(csv);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/contingency/sets/:setId/audit
 * @desc    Get audit trail for a contingency set
 * @access  Private
 */
router.get('/sets/:setId/audit', async (req, res) => {
    try {
        const audits = await contingencyService.getAuditTrail(req.params.setId);
        res.json({ success: true, audits });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/contingency/sets/:setId/recalculate
 * @desc    Manual recalculate for a contingency set
 * @access  Private (Planner, Admin)
 */
router.post('/sets/:setId/recalculate', authorize('central-logistics-planner', 'planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const { setId } = req.params;
        const user = req.user?.email || 'system';

        const setDoc = await ContingencySet.findOne({ setId }).exec();
        if (!setDoc) {
            return res.status(404).json({ success: false, error: 'Set not found' });
        }

        await contingencyService.writeAudit(user, 'MANUAL_RECALCULATE', { setId });

        // Delete existing options
        await ContingencyOption.deleteMany({ setId });

        // Regenerate
        const result = await contingencyService.createContingencySet(
            setDoc.triggerEvent,
            setDoc.basePlanSnapshot,
            setDoc.baseCostBreakdown,
            setDoc.policy,
            { createdBy: user }
        );

        res.json({
            success: true,
            message: 'Recalculation complete',
            optionCount: result.options.length
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/contingency/seed/triggers
 * @desc    Get sample trigger events from seed data
 * @access  Private
 */
router.get('/seed/triggers', async (req, res) => {
    try {
        const seedPath = path.join(__dirname, '..', 'seed-data', 'vessel_event_trigger_samples.json');

        if (fs.existsSync(seedPath)) {
            const data = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            res.json({ success: true, triggers: data });
        } else {
            res.status(404).json({ success: false, error: 'Seed data not found' });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/contingency/seed/ports
 * @desc    Get ports master data
 * @access  Private
 */
router.get('/seed/ports', async (req, res) => {
    try {
        const seedPath = path.join(__dirname, '..', 'seed-data', 'ports_master.json');

        if (fs.existsSync(seedPath)) {
            const data = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
            res.json({ success: true, ports: data });
        } else {
            res.status(404).json({ success: false, error: 'Seed data not found' });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
