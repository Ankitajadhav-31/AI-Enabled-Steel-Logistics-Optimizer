/**
 * Approval Workflow API Routes
 */

const express = require('express');
const router = express.Router();
const approvalService = require('../services/approvalService');
const ApprovalRequest = require('../models/ApprovalRequest');
const ApprovalPolicy = require('../models/ApprovalPolicy');
const PlanVersion = require('../models/PlanVersion');
const { protect, authorize } = require('../middleware/auth');
const logger = require('../config/logger');

// All routes require authentication
router.use(protect);

/**
 * @route   POST /api/approval/requests
 * @desc    Create a new approval request
 * @access  Private (Planner+)
 */
router.post('/requests', authorize('planner', 'central-logistics-planner', 'admin', 'super-admin'), async (req, res) => {
    try {
        const {
            type,
            referencePlanId,
            referenceVersion,
            baselineVersion,
            description,
            attachments,
            planSnapshot,
            costBreakdown
        } = req.body;

        if (!type || !referencePlanId) {
            return res.status(400).json({
                success: false,
                error: 'type and referencePlanId are required'
            });
        }

        const result = await approvalService.createApprovalRequest({
            type,
            referencePlanId,
            referenceVersion,
            baselineVersion,
            submitter: req.user?.email || req.user?.id || 'unknown',
            submitterRole: req.user?.role || 'PLANNER',
            description,
            attachments,
            planSnapshot,
            costBreakdown
        });

        logger.info(`Approval request ${result.request.requestId} created by ${req.user?.email}`);

        res.status(201).json({
            success: true,
            requestId: result.request.requestId,
            status: result.request.status,
            requiredApprovals: result.requiredApprovals,
            policyResults: result.policyResults,
            meta: result.request.meta
        });
    } catch (err) {
        logger.error('Error creating approval request:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/requests
 * @desc    List approval requests (filtered by role/status)
 * @access  Private
 */
router.get('/requests', async (req, res) => {
    try {
        const { status, role, type, priority, page = 1, limit = 20 } = req.query;

        const userRole = role || req.user?.role || 'MANAGER';
        const statusFilter = status ? status.split(',') : ['PENDING', 'ESCALATED'];

        const result = await approvalService.listPendingRequests({
            role: userRole.toUpperCase(),
            status: statusFilter,
            page: parseInt(page),
            limit: parseInt(limit),
            filter: { type, priority }
        });

        res.json({
            success: true,
            ...result
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/requests/my
 * @desc    List requests submitted by current user
 * @access  Private
 */
router.get('/requests/my', async (req, res) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        const submitter = req.user?.email || req.user?.id;

        const query = { submitter };
        if (status) query.status = { $in: status.split(',') };

        const total = await ApprovalRequest.countDocuments(query);
        const requests = await ApprovalRequest.find(query)
            .sort({ createdAt: -1 })
            .skip((parseInt(page) - 1) * parseInt(limit))
            .limit(parseInt(limit))
            .lean();

        res.json({
            success: true,
            requests,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/requests/:id
 * @desc    Get request details with audit trail
 * @access  Private
 */
router.get('/requests/:id', async (req, res) => {
    try {
        const result = await approvalService.getRequestDetails(req.params.id);

        if (!result) {
            return res.status(404).json({ success: false, error: 'Request not found' });
        }

        res.json({ success: true, ...result });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/approval/requests/:id/decision
 * @desc    Submit approval decision
 * @access  Private (Admin only)
 */
router.post('/requests/:id/decision', authorize('admin', 'super-admin'), async (req, res) => {
    try {
        const { decision, comment, overrideReason } = req.body;

        if (!decision || !['APPROVE', 'REJECT', 'OVERRIDE', 'REQUEST_CHANGE'].includes(decision)) {
            return res.status(400).json({
                success: false,
                error: 'Valid decision required: APPROVE, REJECT, OVERRIDE, or REQUEST_CHANGE'
            });
        }

        const request = await approvalService.submitDecision({
            requestId: req.params.id,
            approver: req.user?.email || req.user?.id,
            role: (req.user?.role || 'MANAGER').toUpperCase(),
            decision,
            comment,
            overrideReason
        });

        logger.info(`Decision ${decision} on ${req.params.id} by ${req.user?.email}`);

        res.json({
            success: true,
            requestId: request.requestId,
            status: request.status,
            currentApprovalCount: request.currentApprovalCount,
            requiredApprovalsCount: request.requiredApprovalsCount
        });
    } catch (err) {
        logger.error('Error submitting decision:', err);
        res.status(400).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/approval/requests/:id/apply
 * @desc    Apply approved plan version
 * @access  Private (Admin)
 */
router.post('/requests/:id/apply', authorize('admin', 'super-admin'), async (req, res) => {
    try {
        const result = await approvalService.applyPlanVersion(
            req.params.id,
            req.user?.email || req.user?.id,
            (req.user?.role || 'ADMIN').toUpperCase()
        );

        res.json({
            success: true,
            message: 'Plan version applied successfully',
            planId: result.planVersion.planId,
            versionId: result.planVersion.versionId,
            versionNumber: result.planVersion.versionNumber
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/approval/requests/:id/cancel
 * @desc    Cancel a pending request
 * @access  Private
 */
router.post('/requests/:id/cancel', async (req, res) => {
    try {
        const { reason } = req.body;

        const request = await approvalService.cancelRequest(
            req.params.id,
            req.user?.email || req.user?.id,
            (req.user?.role || 'PLANNER').toUpperCase(),
            reason
        );

        res.json({
            success: true,
            message: 'Request cancelled',
            status: request.status
        });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/requests/:id/audit
 * @desc    Get audit trail for a request
 * @access  Private
 */
router.get('/requests/:id/audit', async (req, res) => {
    try {
        const audits = await approvalService.getAuditTrail(req.params.id);
        res.json({ success: true, audits });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});


/**
 * @route   GET /api/approval/policies
 * @desc    List approval policies
 * @access  Private
 */
router.get('/policies', async (req, res) => {
    try {
        const { activeOnly = 'true' } = req.query;
        const policies = await approvalService.getPolicies(activeOnly === 'true');
        res.json({ success: true, policies });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/approval/policies
 * @desc    Create or update policy
 * @access  Private (Admin)
 */
router.post('/policies', authorize('admin', 'super-admin'), async (req, res) => {
    try {
        const policy = await approvalService.upsertPolicy(
            req.body,
            req.user?.email || req.user?.id
        );

        res.json({
            success: true,
            policy: {
                policyId: policy.policyId,
                name: policy.name,
                active: policy.active,
                rulesCount: policy.rules?.length || 0
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/policies/:id
 * @desc    Get policy details
 * @access  Private
 */
router.get('/policies/:id', async (req, res) => {
    try {
        const policy = await ApprovalPolicy.findOne({ policyId: req.params.id }).lean();

        if (!policy) {
            return res.status(404).json({ success: false, error: 'Policy not found' });
        }

        res.json({ success: true, policy });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   DELETE /api/approval/policies/:id
 * @desc    Deactivate a policy
 * @access  Private (Admin)
 */
router.delete('/policies/:id', authorize('admin', 'super-admin'), async (req, res) => {
    try {
        await ApprovalPolicy.updateOne(
            { policyId: req.params.id },
            { active: false, updatedBy: req.user?.email }
        );

        res.json({ success: true, message: 'Policy deactivated' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/plan-versions/:planId
 * @desc    List versions for a plan
 * @access  Private
 */
router.get('/plan-versions/:planId', async (req, res) => {
    try {
        const versions = await approvalService.getPlanVersions(req.params.planId);
        res.json({ success: true, versions });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/plan-versions/:planId/:versionNumber
 * @desc    Get specific plan version
 * @access  Private
 */
router.get('/plan-versions/:planId/:versionNumber', async (req, res) => {
    try {
        const version = await PlanVersion.findOne({
            planId: req.params.planId,
            versionNumber: parseInt(req.params.versionNumber)
        }).lean();

        if (!version) {
            return res.status(404).json({ success: false, error: 'Version not found' });
        }

        res.json({ success: true, version });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   POST /api/approval/evaluate-policies
 * @desc    Evaluate policies against a plan (preview)
 * @access  Private
 */
router.post('/evaluate-policies', async (req, res) => {
    try {
        const { planSnapshot, costBreakdown, baselineCost } = req.body;

        const result = await approvalService.evaluatePolicies(
            planSnapshot,
            costBreakdown,
            baselineCost || 0
        );

        res.json({
            success: true,
            results: result.results,
            requiredApprovals: result.requiredApprovals,
            escalationRole: result.escalationRole,
            violations: result.violations,
            context: result.context
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * @route   GET /api/approval/stats
 * @desc    Get approval statistics
 * @access  Private
 */
router.get('/stats', async (req, res) => {
    try {
        const [pending, approved, rejected, escalated] = await Promise.all([
            ApprovalRequest.countDocuments({ status: 'PENDING' }),
            ApprovalRequest.countDocuments({ status: 'APPROVED' }),
            ApprovalRequest.countDocuments({ status: 'REJECTED' }),
            ApprovalRequest.countDocuments({ status: 'ESCALATED' })
        ]);

        // Average approval time (for approved requests)
        const approvedRequests = await ApprovalRequest.find({ status: 'APPROVED' })
            .select('createdAt resolvedAt')
            .lean();

        let avgApprovalTimeHours = 0;
        if (approvedRequests.length > 0) {
            const totalTime = approvedRequests.reduce((sum, r) => {
                if (r.resolvedAt && r.createdAt) {
                    return sum + (new Date(r.resolvedAt) - new Date(r.createdAt));
                }
                return sum;
            }, 0);
            avgApprovalTimeHours = (totalTime / approvedRequests.length) / (1000 * 60 * 60);
        }

        res.json({
            success: true,
            stats: {
                pending,
                approved,
                rejected,
                escalated,
                total: pending + approved + rejected + escalated,
                avgApprovalTimeHours: avgApprovalTimeHours.toFixed(2)
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
