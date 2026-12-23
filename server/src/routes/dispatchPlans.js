/**
 * Dispatch Plans API Routes
 * 
 * Handles vessel dispatch planning with allocations
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { protect, authorize } = require('../middleware/auth.middleware');

// Optional auth middleware
const optionalAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'steel-logistics-secret-key');
      req.user = decoded;
    } catch (err) {
      // Continue without user
    }
  }
  next();
};

// Dispatch Plan Schema - flexible to accept any data
const DispatchPlanSchema = new mongoose.Schema({
  planId: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  createdBy: { type: String, default: 'Central Logistics Planner' },
  status: { type: String, default: 'draft' },
  vessels: { type: Array, default: [] },
  summary: { type: Object, default: {} },
  submittedAt: Date,
  approvedAt: Date,
  approvedBy: String,
  rejectedAt: Date,
  rejectedBy: String,
  rejectionReason: String,
  executedAt: Date,
  executedBy: String
}, { timestamps: true, strict: false });

let DispatchPlan;
try {
  DispatchPlan = mongoose.model('DispatchPlan');
} catch {
  DispatchPlan = mongoose.model('DispatchPlan', DispatchPlanSchema);
}

/**
 * GET /api/dispatch-plans/current
 * Get current draft dispatch plan
 */
router.get('/current', optionalAuth, async (req, res) => {
  try {
    const plan = await DispatchPlan.findOne({ status: 'draft' })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: plan
    });
  } catch (error) {
    console.error('Get current plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch current plan',
      message: error.message
    });
  }
});

/**
 * POST /api/dispatch-plans
 * Create or update dispatch plan
 */
router.post('/', optionalAuth, async (req, res) => {
  try {
    const planData = req.body;

    // Check if plan with same ID exists
    let plan = await DispatchPlan.findOne({ planId: planData.planId });

    if (plan) {
      // Update existing
      Object.assign(plan, planData);
      await plan.save();
    } else {
      // Create new
      plan = await DispatchPlan.create(planData);
    }

    res.status(201).json({
      success: true,
      message: 'Dispatch plan saved successfully',
      data: plan
    });
  } catch (error) {
    console.error('Save dispatch plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to save dispatch plan',
      message: error.message
    });
  }
});

/**
 * POST /api/dispatch-plans/submit
 * Submit dispatch plan for approval
 */
router.post('/submit', optionalAuth, async (req, res) => {
  try {
    const planData = {
      ...req.body,
      status: 'submitted',
      submittedAt: new Date()
    };

    let plan = await DispatchPlan.findOne({ planId: planData.planId });

    if (plan) {
      Object.assign(plan, planData);
      await plan.save();
    } else {
      plan = await DispatchPlan.create(planData);
    }

    res.json({
      success: true,
      message: 'Dispatch plan submitted for approval',
      data: plan
    });
  } catch (error) {
    console.error('Submit dispatch plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to submit dispatch plan',
      message: error.message
    });
  }
});

/**
 * POST /api/dispatch-plans/:planId/approve
 * Approve a dispatch plan
 * @access Private (Admin only)
 */
router.post('/:planId/approve', protect, authorize('admin', 'super-admin'), async (req, res) => {
  try {
    const plan = await DispatchPlan.findOne({ planId: req.params.planId });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Dispatch plan not found'
      });
    }

    plan.status = 'approved';
    plan.approvedAt = new Date();
    plan.approvedBy = req.user?.name || 'Manager';
    await plan.save();

    res.json({
      success: true,
      message: 'Dispatch plan approved',
      data: plan
    });
  } catch (error) {
    console.error('Approve dispatch plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to approve dispatch plan',
      message: error.message
    });
  }
});

/**
 * POST /api/dispatch-plans/:planId/reject
 * Reject a dispatch plan
 * @access Private (Admin only)
 */
router.post('/:planId/reject', protect, authorize('admin', 'super-admin'), async (req, res) => {
  try {
    const plan = await DispatchPlan.findOne({ planId: req.params.planId });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Dispatch plan not found'
      });
    }

    plan.status = 'rejected';
    plan.rejectedAt = new Date();
    plan.rejectedBy = req.user?.name || 'Manager';
    plan.rejectionReason = req.body.reason || 'No reason provided';
    await plan.save();

    res.json({
      success: true,
      message: 'Dispatch plan rejected',
      data: plan
    });
  } catch (error) {
    console.error('Reject dispatch plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reject dispatch plan',
      message: error.message
    });
  }
});

/**
 * POST /api/dispatch-plans/:planId/execute
 * Execute an approved dispatch plan
 */
router.post('/:planId/execute', optionalAuth, async (req, res) => {
  try {
    const plan = await DispatchPlan.findOne({ planId: req.params.planId });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Dispatch plan not found'
      });
    }

    if (plan.status !== 'approved') {
      return res.status(400).json({
        success: false,
        error: 'Only approved plans can be executed'
      });
    }

    plan.status = 'executed';
    plan.executedAt = new Date();
    plan.executedBy = req.user?.name || 'System';
    await plan.save();

    res.json({
      success: true,
      message: 'Dispatch plan executed successfully',
      data: plan
    });
  } catch (error) {
    console.error('Execute dispatch plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute dispatch plan',
      message: error.message
    });
  }
});

// ============================================
// Individual Vessel Approval Endpoints
// ============================================

/**
 * POST /api/dispatch-plans/:planId/vessels/:vesselId/submit
 * Submit individual vessel for approval
 */
router.post('/:planId/vessels/:vesselId/submit', optionalAuth, async (req, res) => {
  try {
    const { planId, vesselId } = req.params;
    let plan = await DispatchPlan.findOne({ planId });

    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' });
    }

    const vesselIdx = plan.vessels.findIndex(v => v.vesselId?.toString() === vesselId || v.vesselId === vesselId);
    if (vesselIdx === -1) {
      return res.status(404).json({ success: false, error: 'Vessel not found in plan' });
    }

    plan.vessels[vesselIdx].approvalStatus = 'submitted';
    plan.vessels[vesselIdx].submittedAt = new Date();
    await plan.save();

    res.json({
      success: true,
      message: 'Vessel submitted for approval',
      data: plan.vessels[vesselIdx]
    });
  } catch (error) {
    console.error('Submit vessel error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/dispatch-plans/:planId/vessels/:vesselId/approve
 * Approve individual vessel
 */
router.post('/:planId/vessels/:vesselId/approve', optionalAuth, async (req, res) => {
  try {
    const { planId, vesselId } = req.params;
    let plan = await DispatchPlan.findOne({ planId });

    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' });
    }

    const vesselIdx = plan.vessels.findIndex(v => v.vesselId?.toString() === vesselId || v.vesselId === vesselId);
    if (vesselIdx === -1) {
      return res.status(404).json({ success: false, error: 'Vessel not found in plan' });
    }

    plan.vessels[vesselIdx].approvalStatus = 'approved';
    plan.vessels[vesselIdx].approvedAt = new Date();
    plan.vessels[vesselIdx].approvedBy = req.user?.name || 'Manager';
    await plan.save();

    res.json({
      success: true,
      message: 'Vessel approved',
      data: plan.vessels[vesselIdx]
    });
  } catch (error) {
    console.error('Approve vessel error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/dispatch-plans/:planId/vessels/:vesselId/reject
 * Reject individual vessel
 */
router.post('/:planId/vessels/:vesselId/reject', optionalAuth, async (req, res) => {
  try {
    const { planId, vesselId } = req.params;
    const { reason } = req.body;
    let plan = await DispatchPlan.findOne({ planId });

    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' });
    }

    const vesselIdx = plan.vessels.findIndex(v => v.vesselId?.toString() === vesselId || v.vesselId === vesselId);
    if (vesselIdx === -1) {
      return res.status(404).json({ success: false, error: 'Vessel not found in plan' });
    }

    plan.vessels[vesselIdx].approvalStatus = 'rejected';
    plan.vessels[vesselIdx].rejectedAt = new Date();
    plan.vessels[vesselIdx].rejectedBy = req.user?.name || 'Manager';
    plan.vessels[vesselIdx].rejectionReason = reason || 'No reason provided';
    await plan.save();

    res.json({
      success: true,
      message: 'Vessel rejected',
      data: plan.vessels[vesselIdx]
    });
  } catch (error) {
    console.error('Reject vessel error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/dispatch-plans/:planId/vessels/:vesselId/execute
 * Execute individual vessel allocation
 */
router.post('/:planId/vessels/:vesselId/execute', optionalAuth, async (req, res) => {
  try {
    const { planId, vesselId } = req.params;
    let plan = await DispatchPlan.findOne({ planId });

    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' });
    }

    const vesselIdx = plan.vessels.findIndex(v => v.vesselId?.toString() === vesselId || v.vesselId === vesselId);
    if (vesselIdx === -1) {
      return res.status(404).json({ success: false, error: 'Vessel not found in plan' });
    }

    if (plan.vessels[vesselIdx].approvalStatus !== 'approved') {
      return res.status(400).json({ success: false, error: 'Only approved vessels can be executed' });
    }

    plan.vessels[vesselIdx].approvalStatus = 'executed';
    plan.vessels[vesselIdx].executedAt = new Date();
    await plan.save();

    // TODO: Update actual vessel allocations in Vessel collection

    res.json({
      success: true,
      message: 'Vessel executed successfully',
      data: plan.vessels[vesselIdx]
    });
  } catch (error) {
    console.error('Execute vessel error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/dispatch-plans
 * Get all dispatch plans
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status) query.status = status;

    const plans = await DispatchPlan.find(query)
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({
      success: true,
      data: plans,
      count: plans.length
    });
  } catch (error) {
    console.error('Get dispatch plans error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch dispatch plans',
      message: error.message
    });
  }
});

/**
 * GET /api/dispatch-plans/:planId
 * Get a specific dispatch plan
 */
router.get('/:planId', optionalAuth, async (req, res) => {
  try {
    const plan = await DispatchPlan.findOne({ planId: req.params.planId });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Dispatch plan not found'
      });
    }

    res.json({
      success: true,
      data: plan
    });
  } catch (error) {
    console.error('Get dispatch plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch dispatch plan',
      message: error.message
    });
  }
});

module.exports = router;
