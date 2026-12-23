/**
 * Sequential Discharge Rules API Client
 * 
 * Frontend service for Haldia sequencing and lightering validation
 */

import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

/**
 * Validate a plan's vessel sequence
 * @param {Object} planData - Plan with vesselCalls, vesselType, laneCode, totalCargoTons
 * @returns {Promise<Object>} Validation result
 */
export const validatePlanSequence = async (planData) => {
    try {
        const response = await axios.post(`${API_BASE}/sequence-rules/validate`, planData);
        return response.data;
    } catch (error) {
        console.error('Validate plan sequence error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Quick validation for optimizer (just port sequence)
 * @param {Array} portSequence - Array of port codes
 * @param {string} vesselType - Vessel type
 * @param {string} laneCode - Lane code
 * @returns {Promise<Object>} Validation result
 */
export const validateSequence = async (portSequence, vesselType, laneCode) => {
    try {
        const response = await axios.post(`${API_BASE}/sequence-rules/validate-sequence`, {
            portSequence,
            vesselType,
            laneCode
        });
        return response.data;
    } catch (error) {
        console.error('Validate sequence error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get lightering recommendations for a shallow port
 * @param {string} portCode - Port code (e.g., 'HALDIA')
 * @param {string} vesselType - Vessel type
 * @param {number} totalCargoTons - Total cargo tonnage
 * @returns {Promise<Object>} Lightering recommendations
 */
export const getLighteringRecommendations = async (portCode, vesselType, totalCargoTons) => {
    try {
        const response = await axios.get(
            `${API_BASE}/sequence-rules/lightering-recommendations/${portCode}`,
            {
                params: { vesselType, totalCargoTons }
            }
        );
        return response.data;
    } catch (error) {
        console.error('Get lightering recommendations error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get all active sequence rules
 * @returns {Promise<Array>} Array of sequence rules
 */
export const getSequenceRules = async () => {
    try {
        const response = await axios.get(`${API_BASE}/sequence-rules`);
        return response.data;
    } catch (error) {
        console.error('Get sequence rules error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get all active lightering rules
 * @param {string} vesselType - Optional vessel type filter
 * @param {string} lane - Optional lane filter
 * @returns {Promise<Array>} Array of lightering rules
 */
export const getLighteringRules = async (vesselType = null, lane = null) => {
    try {
        const params = {};
        if (vesselType) params.vesselType = vesselType;
        if (lane) params.lane = lane;

        const response = await axios.get(`${API_BASE}/sequence-rules/lightering`, { params });
        return response.data;
    } catch (error) {
        console.error('Get lightering rules error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get port hydrography data
 * @param {string} category - Optional category filter (DEEP_WATER, SHALLOW_TIDAL, etc.)
 * @param {boolean} lighteringCapable - Optional filter for lightering capable ports
 * @returns {Promise<Array>} Array of port hydrography data
 */
export const getPortHydrography = async (category = null, lighteringCapable = null) => {
    try {
        const params = {};
        if (category) params.category = category;
        if (lighteringCapable !== null) params.lighteringCapable = lighteringCapable;

        const response = await axios.get(`${API_BASE}/sequence-rules/ports/hydrography`, { params });
        return response.data;
    } catch (error) {
        console.error('Get port hydrography error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Validate plan draft (without saving)
 * @param {Object} planData - Plan data to validate
 * @returns {Promise<Object>} Validation result
 */
export const validatePlanDraft = async (planData) => {
    try {
        const response = await axios.post(`${API_BASE}/plans/validate`, planData);
        return response.data;
    } catch (error) {
        console.error('Validate plan draft error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Create a new plan
 * @param {Object} planData - Plan data
 * @returns {Promise<Object>} Created plan
 */
export const createPlan = async (planData) => {
    try {
        const response = await axios.post(`${API_BASE}/plans`, planData);
        return response.data;
    } catch (error) {
        // Handle 409 Conflict (sequence rule violation)
        if (error.response?.status === 409) {
            throw error.response.data;
        }
        console.error('Create plan error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Update an existing plan
 * @param {string} planId - Plan ID
 * @param {Object} planData - Updated plan data
 * @returns {Promise<Object>} Updated plan
 */
export const updatePlan = async (planId, planData) => {
    try {
        const response = await axios.put(`${API_BASE}/plans/${planId}`, planData);
        return response.data;
    } catch (error) {
        // Handle 409 Conflict (sequence rule violation)
        if (error.response?.status === 409) {
            throw error.response.data;
        }
        console.error('Update plan error:', error);
        throw error.response?.data || error;
    }
};

export default {
    validatePlanSequence,
    validateSequence,
    getLighteringRecommendations,
    getSequenceRules,
    getLighteringRules,
    getPortHydrography,
    validatePlanDraft,
    createPlan,
    updatePlan
};
