/**
 * Logistics Plans API Routes
 * 
 * Handles creation, validation, approval workflow, and management of logistics plans
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { protect, authorize } = require('../middleware/auth.middleware');

// Plan Schema for logistics plans (different from voyage plans)
const LogisticsPlanSchema = new mongoose.Schema({
  planName: { type: String, required: true },
  planPeriod: { type: String, enum: ['weekly', 'monthly', 'quarterly'], default: 'monthly' },
  startDate: { type: Date },
  endDate: { type: Date },
  description: { type: String },
  priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'approved', 'rejected', 'executed'],
    default: 'submitted'
  },
  vesselAllocations: { type: Array, default: [] },
  rakeSchedules: { type: Array, default: [] },
  portAllocations: { type: Array, default: [] },
  plantAllocations: { type: Array, default: [] },
  notes: { type: String },
  submittedBy: { type: String },
  submittedAt: { type: Date },
  approvedBy: { type: String },
  approvedAt: { type: Date },
  rejectedBy: { type: String },
  rejectedAt: { type: Date },
  rejectionReason: { type: String },
  executedBy: { type: String },
  executedAt: { type: Date }
}, { timestamps: true, strict: false });

let LogisticsPlan;
try {
  LogisticsPlan = mongoose.model('LogisticsPlan');
} catch {
  LogisticsPlan = mongoose.model('LogisticsPlan', LogisticsPlanSchema);
}

// Optional auth middleware - allows requests without token
const optionalAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'steel-logistics-secret-key');
      req.user = decoded;
    } catch (err) {
      // Token invalid, continue without user
    }
  }
  next();
};

/**
 * POST /api/plans
 * Create a new logistics plan
 */
router.post('/', optionalAuth, async (req, res) => {
  try {
    console.log('Creating plan with data:', JSON.stringify(req.body, null, 2));

    const planData = {
      ...req.body,
      submittedBy: req.body.submittedBy || req.user?.name || 'System',
      submittedAt: req.body.submittedAt || new Date()
    };

    const plan = await LogisticsPlan.create(planData);

    res.status(201).json({
      success: true,
      message: 'Plan created successfully',
      data: plan
    });
  } catch (error) {
    console.error('Create plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create plan',
      message: error.message
    });
  }
});

/**
 * GET /api/plans
 * Get all plans with optional filters
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { status, fromDate, toDate, priority } = req.query;
    const query = {};

    if (status && status !== 'all') query.status = status;
    if (priority) query.priority = priority;
    if (fromDate || toDate) {
      query.submittedAt = {};
      if (fromDate) query.submittedAt.$gte = new Date(fromDate);
      if (toDate) query.submittedAt.$lte = new Date(toDate);
    }

    const plans = await LogisticsPlan.find(query)
      .sort({ submittedAt: -1 })
      .limit(100);

    res.json({
      success: true,
      data: plans,
      count: plans.length
    });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch plans',
      message: error.message
    });
  }
});

/**
 * GET /api/plans/:id
 * Get a specific plan
 */
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const plan = await LogisticsPlan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Plan not found'
      });
    }

    res.json({
      success: true,
      data: plan
    });
  } catch (error) {
    console.error('Get plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch plan',
      message: error.message
    });
  }
});

/**
 * PUT /api/plans/:id
 * Update an existing plan
 */
router.put('/:id', optionalAuth, async (req, res) => {
  try {
    const plan = await LogisticsPlan.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedAt: new Date() },
      { new: true }
    );

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Plan not found'
      });
    }

    res.json({
      success: true,
      message: 'Plan updated successfully',
      data: plan
    });
  } catch (error) {
    console.error('Update plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update plan',
      message: error.message
    });
  }
});

/**
 * POST /api/plans/:id/approve
 * Approve a submitted plan
 * @access Private (Admin only)
 */
router.post('/:id/approve', protect, authorize('admin', 'super-admin'), async (req, res) => {
  try {
    const plan = await LogisticsPlan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Plan not found'
      });
    }

    if (plan.status !== 'submitted') {
      return res.status(400).json({
        success: false,
        error: 'Only submitted plans can be approved'
      });
    }

    plan.status = 'approved';
    plan.approvedBy = req.user?.name || req.body.approvedBy || 'Manager';
    plan.approvedAt = new Date();
    await plan.save();

    res.json({
      success: true,
      message: 'Plan approved successfully',
      data: plan
    });
  } catch (error) {
    console.error('Approve plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to approve plan',
      message: error.message
    });
  }
});

/**
 * POST /api/plans/:id/reject
 * Reject a submitted plan
 * @access Private (Admin only)
 */
router.post('/:id/reject', protect, authorize('admin', 'super-admin'), async (req, res) => {
  try {
    const plan = await LogisticsPlan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Plan not found'
      });
    }

    if (plan.status !== 'submitted') {
      return res.status(400).json({
        success: false,
        error: 'Only submitted plans can be rejected'
      });
    }

    plan.status = 'rejected';
    plan.rejectedBy = req.user?.name || req.body.rejectedBy || 'Manager';
    plan.rejectedAt = new Date();
    plan.rejectionReason = req.body.reason || 'No reason provided';
    await plan.save();

    res.json({
      success: true,
      message: 'Plan rejected',
      data: plan
    });
  } catch (error) {
    console.error('Reject plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reject plan',
      message: error.message
    });
  }
});

/**
 * POST /api/plans/:id/execute
 * Execute an approved plan
 */
router.post('/:id/execute', optionalAuth, async (req, res) => {
  try {
    const plan = await LogisticsPlan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Plan not found'
      });
    }

    if (plan.status !== 'approved') {
      return res.status(400).json({
        success: false,
        error: 'Only approved plans can be executed'
      });
    }

    plan.status = 'executed';
    plan.executedBy = req.user?.name || req.body.executedBy || 'System';
    plan.executedAt = new Date();
    await plan.save();

    // TODO: Trigger actual execution logic (update vessel allocations, etc.)

    res.json({
      success: true,
      message: 'Plan executed successfully',
      data: plan
    });
  } catch (error) {
    console.error('Execute plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute plan',
      message: error.message
    });
  }
});

/**
 * DELETE /api/plans/:id
 * Delete a plan (only draft or rejected)
 */
router.delete('/:id', optionalAuth, async (req, res) => {
  try {
    const plan = await LogisticsPlan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Plan not found'
      });
    }

    if (!['draft', 'rejected'].includes(plan.status)) {
      return res.status(400).json({
        success: false,
        error: 'Only draft or rejected plans can be deleted'
      });
    }

    await LogisticsPlan.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Plan deleted successfully'
    });
  } catch (error) {
    console.error('Delete plan error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete plan',
      message: error.message
    });
  }
});

module.exports = router;
