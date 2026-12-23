/**
 * Quality Management API Client
 * 
 * Frontend service for quality validation, blend suggestions, and allocation
 */

import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

/**
 * Validate a lot against plant quality specifications
 */
export const validateLot = async (lotId, plantId) => {
    try {
        const response = await axios.post(`${API_BASE}/quality/validate-lot`, {
            lotId,
            plantId
        });
        return response.data;
    } catch (error) {
        console.error('Validate lot error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Suggest blend combinations to meet plant specifications
 */
export const suggestBlend = async (plantId, requiredTons, options = {}) => {
    try {
        const response = await axios.post(`${API_BASE}/quality/suggest-blend`, {
            plantId,
            requiredTons,
            ...options
        });
        return response.data;
    } catch (error) {
        console.error('Suggest blend error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Allocate and reserve lots for a blend
 */
export const allocateBlend = async (planId, blend) => {
    try {
        const response = await axios.post(`${API_BASE}/quality/allocate-blend`, {
            planId,
            blend
        });
        return response.data;
    } catch (error) {
        console.error('Allocate blend error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get all quality specifications
 */
export const getQualitySpecs = async (filters = {}) => {
    try {
        const response = await axios.get(`${API_BASE}/quality/specs`, { params: filters });
        return response.data;
    } catch (error) {
        console.error('Get quality specs error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get blend recipes
 */
export const getBlendRecipes = async (filters = {}) => {
    try {
        const response = await axios.get(`${API_BASE}/quality/blend-recipes`, { params: filters });
        return response.data;
    } catch (error) {
        console.error('Get blend recipes error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get plant quality demands
 */
export const getPlantDemands = async (filters = {}) => {
    try {
        const response = await axios.get(`${API_BASE}/quality/plant-demands`, { params: filters });
        return response.data;
    } catch (error) {
        console.error('Get plant demands error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get port stock with quality attributes
 */
export const getPortStockQuality = async (portCode) => {
    try {
        const response = await axios.get(`${API_BASE}/quality/port-stock/${portCode}`);
        return response.data;
    } catch (error) {
        console.error('Get port stock quality error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get tolerance rules
 */
export const getToleranceRules = async (productType) => {
    try {
        const response = await axios.get(`${API_BASE}/quality/tolerance-rules`, {
            params: { productType }
        });
        return response.data;
    } catch (error) {
        console.error('Get tolerance rules error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Create or update quality specification
 */
export const saveQualitySpec = async (specData) => {
    try {
        const response = await axios.post(`${API_BASE}/quality/specs`, specData);
        return response.data;
    } catch (error) {
        console.error('Save quality spec error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Create or update blend recipe
 */
export const saveBlendRecipe = async (recipeData) => {
    try {
        const response = await axios.post(`${API_BASE}/quality/blend-recipes`, recipeData);
        return response.data;
    } catch (error) {
        console.error('Save blend recipe error:', error);
        throw error.response?.data || error;
    }
};
