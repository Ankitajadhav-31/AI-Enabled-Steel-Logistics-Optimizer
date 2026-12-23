import api from '../api';

/**
 * Business Rules & Override API Calls
 * Frontend service for rule validation and override management
 */

/**
 * Validate a plan against all rules
 * @param {Object} plan - Plan object with vessel, route, sequence
 * @returns {Promise<Object>} Validation result with violations
 */
export const validatePlan = async (plan) => {
    try {
        const response = await api.post('/rules/validate-plan', plan);
        return response.data;
    } catch (error) {
        console.error('Plan validation error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get all business rules
 * @returns {Promise<Object>} List of business rules
 */
export const getBusinessRules = async () => {
    try {
        const response = await api.get('/rules/business');
        return response.data;
    } catch (error) {
        console.error('Get business rules error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get all port call rules
 * @returns {Promise<Object>} List of port call rules
 */
export const getPortCallRules = async () => {
    try {
        const response = await api.get('/rules/port-call');
        return response.data;
    } catch (error) {
        console.error('Get port call rules error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get all sequence rules
 * @returns {Promise<Object>} List of sequence rules
 */
export const getSequenceRules = async () => {
    try {
        const response = await api.get('/rules/sequence');
        return response.data;
    } catch (error) {
        console.error('Get sequence rules error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Request override for rule violations
 * @param {Object} overrideRequest - Override request data
 * @returns {Promise<Object>} Created override request
 */
export const requestOverride = async (overrideRequest) => {
    try {
        const response = await api.post('/overrides/request', overrideRequest);
        return response.data;
    } catch (error) {
        console.error('Request override error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get pending override requests
 * @returns {Promise<Object>} List of pending requests
 */
export const getPendingOverrides = async () => {
    try {
        const response = await api.get('/overrides/pending');
        return response.data;
    } catch (error) {
        console.error('Get pending overrides error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get override request details
 * @param {string} id - Override request ID
 * @returns {Promise<Object>} Override request details
 */
export const getOverrideRequest = async (id) => {
    try {
        const response = await api.get(`/overrides/${id}`);
        return response.data;
    } catch (error) {
        console.error('Get override request error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Approve override request
 * @param {string} id - Override request ID
 * @param {string} reason - Approval reason
 * @returns {Promise<Object>} Approval result
 */
export const approveOverride = async (id, reason) => {
    try {
        const response = await api.post(`/overrides/${id}/approve`, { reason });
        return response.data;
    } catch (error) {
        console.error('Approve override error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Deny override request
 * @param {string} id - Override request ID
 * @param {string} reason - Denial reason
 * @returns {Promise<Object>} Denial result
 */
export const denyOverride = async (id, reason) => {
    try {
        const response = await api.post(`/overrides/${id}/deny`, { reason });
        return response.data;
    } catch (error) {
        console.error('Deny override error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Add comment to override request
 * @param {string} id - Override request ID
 * @param {string} comment - Comment text
 * @returns {Promise<Object>} Updated override request
 */
export const addOverrideComment = async (id, comment) => {
    try {
        const response = await api.post(`/overrides/${id}/comment`, { comment });
        return response.data;
    } catch (error) {
        console.error('Add comment error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get override requests for a plan
 * @param {string} planId - Plan ID
 * @returns {Promise<Object>} List of override requests
 */
export const getPlanOverrides = async (planId) => {
    try {
        const response = await api.get(`/overrides/plan/${planId}`);
        return response.data;
    } catch (error) {
        console.error('Get plan overrides error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get current user's override requests
 * @returns {Promise<Object>} List of user's override requests
 */
export const getMyOverrideRequests = async () => {
    try {
        const response = await api.get('/overrides/my-requests');
        return response.data;
    } catch (error) {
        console.error('Get my requests error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Format violations for display
 * @param {Array} violations - Array of violations
 * @returns {Object} Formatted violations
 */
export const formatViolations = (violations) => {
    if (!violations || violations.length === 0) {
        return {
            hard: [],
            soft: [],
            totalPenalty: 0
        };
    }

    const hard = violations.filter(v => v.severity === 'HARD');
    const soft = violations.filter(v => v.severity === 'SOFT');
    const totalPenalty = soft.reduce((sum, v) => sum + (v.penaltyInr || 0), 0);

    return {
        hard,
        soft,
        totalPenalty,
        hasHardViolations: hard.length > 0,
        hasSoftViolations: soft.length > 0
    };
};

/**
 * Get violation severity color
 * @param {string} severity - Violation severity (HARD/SOFT)
 * @returns {string} Tailwind color class
 */
export const getViolationColor = (severity) => {
    return severity === 'HARD'
        ? 'bg-red-100 text-red-800 border-red-300'
        : 'bg-yellow-100 text-yellow-800 border-yellow-300';
};

/**
 * Get violation icon
 * @param {string} severity - Violation severity
 * @returns {string} Icon name
 */
export const getViolationIcon = (severity) => {
    return severity === 'HARD' ? 'AlertCircle' : 'AlertTriangle';
};

export default {
    validatePlan,
    getBusinessRules,
    getPortCallRules,
    getSequenceRules,
    requestOverride,
    getPendingOverrides,
    getOverrideRequest,
    approveOverride,
    denyOverride,
    addOverrideComment,
    getPlanOverrides,
    getMyOverrideRequests,
    formatViolations,
    getViolationColor,
    getViolationIcon
};
