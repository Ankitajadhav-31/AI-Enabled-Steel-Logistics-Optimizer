/**
 * Optimization Plans Service
 * Manages saved optimization plans with localStorage persistence and API sync
 */

const STORAGE_KEY = 'steel_logistics_optimization_plans';

// Plan statuses for approval workflow
export const PLAN_STATUS = {
  DRAFT: 'draft',
  PENDING_APPROVAL: 'pending_approval',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  IMPLEMENTED: 'implemented',
  CANCELLED: 'cancelled'
};

// Get all saved plans
export const getPlans = () => {
  try {
    const plans = localStorage.getItem(STORAGE_KEY);
    return plans ? JSON.parse(plans) : [];
  } catch (error) {
    console.error('Error reading plans:', error);
    return [];
  }
};

// Save a new optimization plan
export const savePlan = (planData) => {
  const plans = getPlans();
  const newPlan = {
    id: `OPT-${Date.now()}`,
    createdAt: new Date().toISOString(),
    createdBy: planData.createdBy || 'planner',
    status: PLAN_STATUS.DRAFT,
    ...planData,
    history: [{
      action: 'created',
      timestamp: new Date().toISOString(),
      user: planData.createdBy || 'planner'
    }]
  };
  
  plans.unshift(newPlan);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans.slice(0, 50))); // Keep last 50
  return newPlan;
};

// Submit plan for approval
export const submitForApproval = (planId, submittedBy) => {
  const plans = getPlans();
  const planIndex = plans.findIndex(p => p.id === planId);
  
  if (planIndex === -1) return null;
  
  plans[planIndex].status = PLAN_STATUS.PENDING_APPROVAL;
  plans[planIndex].submittedAt = new Date().toISOString();
  plans[planIndex].submittedBy = submittedBy;
  plans[planIndex].history.push({
    action: 'submitted_for_approval',
    timestamp: new Date().toISOString(),
    user: submittedBy
  });
  
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  return plans[planIndex];
};


// Approve a plan (approver action)
export const approvePlan = (planId, approvedBy, comments = '') => {
  const plans = getPlans();
  const planIndex = plans.findIndex(p => p.id === planId);
  
  if (planIndex === -1) return null;
  
  plans[planIndex].status = PLAN_STATUS.APPROVED;
  plans[planIndex].approvedAt = new Date().toISOString();
  plans[planIndex].approvedBy = approvedBy;
  plans[planIndex].approvalComments = comments;
  plans[planIndex].history.push({
    action: 'approved',
    timestamp: new Date().toISOString(),
    user: approvedBy,
    comments
  });
  
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  return plans[planIndex];
};

// Reject a plan (approver action)
export const rejectPlan = (planId, rejectedBy, reason) => {
  const plans = getPlans();
  const planIndex = plans.findIndex(p => p.id === planId);
  
  if (planIndex === -1) return null;
  
  plans[planIndex].status = PLAN_STATUS.REJECTED;
  plans[planIndex].rejectedAt = new Date().toISOString();
  plans[planIndex].rejectedBy = rejectedBy;
  plans[planIndex].rejectionReason = reason;
  plans[planIndex].history.push({
    action: 'rejected',
    timestamp: new Date().toISOString(),
    user: rejectedBy,
    reason
  });
  
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  return plans[planIndex];
};

// Mark plan as implemented (planner action after approval)
export const implementPlan = (planId, implementedBy) => {
  const plans = getPlans();
  const planIndex = plans.findIndex(p => p.id === planId);
  
  if (planIndex === -1) return null;
  if (plans[planIndex].status !== PLAN_STATUS.APPROVED) {
    throw new Error('Plan must be approved before implementation');
  }
  
  plans[planIndex].status = PLAN_STATUS.IMPLEMENTED;
  plans[planIndex].implementedAt = new Date().toISOString();
  plans[planIndex].implementedBy = implementedBy;
  plans[planIndex].history.push({
    action: 'implemented',
    timestamp: new Date().toISOString(),
    user: implementedBy
  });
  
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  return plans[planIndex];
};

// Get plan by ID
export const getPlanById = (planId) => {
  const plans = getPlans();
  return plans.find(p => p.id === planId) || null;
};

// Get plans by status
export const getPlansByStatus = (status) => {
  const plans = getPlans();
  return plans.filter(p => p.status === status);
};

// Get recent plans (for dashboard)
export const getRecentPlans = (limit = 5) => {
  const plans = getPlans();
  return plans.slice(0, limit);
};

// Get pending approval count
export const getPendingApprovalCount = () => {
  return getPlansByStatus(PLAN_STATUS.PENDING_APPROVAL).length;
};

// Delete a plan (only drafts can be deleted)
export const deletePlan = (planId) => {
  const plans = getPlans();
  const plan = plans.find(p => p.id === planId);
  
  if (!plan || plan.status !== PLAN_STATUS.DRAFT) {
    throw new Error('Only draft plans can be deleted');
  }
  
  const filtered = plans.filter(p => p.id !== planId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return true;
};

// Update plan details (only drafts)
export const updatePlan = (planId, updates) => {
  const plans = getPlans();
  const planIndex = plans.findIndex(p => p.id === planId);
  
  if (planIndex === -1) return null;
  if (plans[planIndex].status !== PLAN_STATUS.DRAFT) {
    throw new Error('Only draft plans can be updated');
  }
  
  plans[planIndex] = { ...plans[planIndex], ...updates, updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  return plans[planIndex];
};

export default {
  PLAN_STATUS,
  getPlans,
  savePlan,
  submitForApproval,
  approvePlan,
  rejectPlan,
  implementPlan,
  getPlanById,
  getPlansByStatus,
  getRecentPlans,
  getPendingApprovalCount,
  deletePlan,
  updatePlan
};
