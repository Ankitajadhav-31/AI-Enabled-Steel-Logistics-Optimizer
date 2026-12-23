/**
 * Plan Lifecycle States & Transitions
 */

const PLAN_STATES = {
    DRAFT: 'DRAFT',
    SIMULATED: 'SIMULATED',
    SUBMITTED: 'SUBMITTED',
    APPROVED: 'APPROVED',
    ACTIVE: 'ACTIVE',
    COMPLETED: 'COMPLETED',
    ARCHIVED: 'ARCHIVED'
};

const STATE_METADATA = {
    DRAFT: {
        requiresApproval: false,
        autoTransitionAllowed: false,
        allowedRoles: ['PLANNER', 'MANAGER', 'ADMIN'],
        requiredApprovals: 0,
        description: 'Plan is being drafted and can be edited'
    },
    SIMULATED: {
        requiresApproval: false,
        autoTransitionAllowed: true,
        allowedRoles: ['PLANNER', 'MANAGER', 'ADMIN'],
        requiredApprovals: 0,
        description: 'Plan has been simulated with cost breakdown'
    },
    SUBMITTED: {
        requiresApproval: true,
        autoTransitionAllowed: false,
        allowedRoles: ['PLANNER', 'MANAGER', 'ADMIN'],
        requiredApprovals: 1,
        description: 'Plan submitted for approval'
    },
    APPROVED: {
        requiresApproval: false,
        autoTransitionAllowed: false,
        allowedRoles: ['MANAGER', 'EXECUTIVE', 'ADMIN'],
        requiredApprovals: 0,
        description: 'Plan approved and ready for activation'
    },
    ACTIVE: {
        requiresApproval: false,
        autoTransitionAllowed: false,
        allowedRoles: ['MANAGER', 'EXECUTIVE', 'ADMIN'],
        requiredApprovals: 0,
        description: 'Plan is currently active and executing'
    },
    COMPLETED: {
        requiresApproval: false,
        autoTransitionAllowed: true,
        allowedRoles: ['EXECUTIVE', 'ADMIN'],
        requiredApprovals: 0,
        description: 'Plan execution completed'
    },
    ARCHIVED: {
        requiresApproval: false,
        autoTransitionAllowed: true,
        allowedRoles: ['ADMIN'],
        requiredApprovals: 0,
        description: 'Plan archived for historical reference'
    }
};

const VALID_TRANSITIONS = {
    DRAFT: ['SIMULATED', 'ARCHIVED'],
    SIMULATED: ['DRAFT', 'SUBMITTED', 'ARCHIVED'],
    SUBMITTED: ['APPROVED', 'DRAFT', 'ARCHIVED'],
    APPROVED: ['ACTIVE', 'DRAFT', 'ARCHIVED'],
    ACTIVE: ['COMPLETED', 'ARCHIVED'],
    COMPLETED: ['ARCHIVED'],
    ARCHIVED: []
};

const isValidTransition = (fromState, toState) => {
    if (!VALID_TRANSITIONS[fromState]) return false;
    return VALID_TRANSITIONS[fromState].includes(toState);
};

const canUserTransition = (fromState, toState, userRole) => {
    if (!isValidTransition(fromState, toState)) return false;
    const targetMetadata = STATE_METADATA[toState];
    return targetMetadata.allowedRoles.includes(userRole);
};

module.exports = {
    PLAN_STATES,
    STATE_METADATA,
    VALID_TRANSITIONS,
    isValidTransition,
    canUserTransition
};
