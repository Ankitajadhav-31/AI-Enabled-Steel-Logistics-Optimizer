/**
 * Rake Management API Client
 * 
 * Frontend service for rake availability, reservation, and scheduling
 */

import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

/**
 * Get available rakes for a port and time window
 */
export const getAvailableRakes = async (portCode, start, end, rakeType = null) => {
    try {
        const params = { portCode, start, end };
        if (rakeType) params.rakeType = rakeType;

        const response = await axios.get(`${API_BASE}/rakes/available`, { params });
        return response.data;
    } catch (error) {
        console.error('Get available rakes error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Reserve a rake for a plan
 */
export const reserveRake = async (rakeId, planId, slot) => {
    try {
        const response = await axios.post(`${API_BASE}/rakes/reserve`, {
            rakeId,
            planId,
            slot
        });
        return response.data;
    } catch (error) {
        console.error('Reserve rake error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Release a rake reservation
 */
export const releaseRakeReservation = async (scheduleId) => {
    try {
        const response = await axios.post(`${API_BASE}/rakes/release`, {
            scheduleId
        });
        return response.data;
    } catch (error) {
        console.error('Release rake error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Simulate rake allocation for a plan
 */
export const simulateRakeAllocation = async (plan) => {
    try {
        const response = await axios.post(`${API_BASE}/rakes/simulate-allocation`, plan);
        return response.data;
    } catch (error) {
        console.error('Simulate allocation error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Auto-assign rakes for a plan
 */
export const autoAssignRakes = async (plan) => {
    try {
        const response = await axios.post(`${API_BASE}/rakes/auto-assign`, plan);
        return response.data;
    } catch (error) {
        console.error('Auto-assign rakes error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get siding capacity for a port
 */
export const getSidingCapacity = async (portCode, windowStart, windowEnd) => {
    try {
        const response = await axios.get(`${API_BASE}/rakes/siding/${portCode}`, {
            params: { windowStart, windowEnd }
        });
        return response.data;
    } catch (error) {
        console.error('Get siding capacity error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get rake event log
 */
export const getRakeEvents = async (rakeId, options = {}) => {
    try {
        const response = await axios.get(`${API_BASE}/rakes/events/${rakeId}`, {
            params: options
        });
        return response.data;
    } catch (error) {
        console.error('Get rake events error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get all rakes
 */
export const getRakes = async (filters = {}) => {
    try {
        const response = await axios.get(`${API_BASE}/rakes`, { params: filters });
        return response.data;
    } catch (error) {
        console.error('Get rakes error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get rake schedules
 */
export const getRakeSchedules = async (filters = {}) => {
    try {
        const response = await axios.get(`${API_BASE}/rakes/schedules`, { params: filters });
        return response.data;
    } catch (error) {
        console.error('Get schedules error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Update schedule status
 */
export const updateScheduleStatus = async (scheduleId, status, details = {}) => {
    try {
        const response = await axios.put(
            `${API_BASE}/rakes/schedules/${scheduleId}/status`,
            { status, ...details }
        );
        return response.data;
    } catch (error) {
        console.error('Update schedule status error:', error);
        throw error.response?.data || error;
    }
};

/**
 * Get turnaround time for port and rake type
 */
export const getTurnaroundTime = async (portCode, rakeType) => {
    try {
        const response = await axios.get(`${API_BASE}/rakes/turnaround/${portCode}/${rakeType}`);
        return response.data;
    } catch (error) {
        console.error('Get turnaround time error:', error);
        throw error.response?.data || error;
    }
};

export default {
    getAvailableRakes,
    reserveRake,
    releaseRakeReservation,
    simulateRakeAllocation,
    autoAssignRakes,
    getSidingCapacity,
    getRakeEvents,
    getRakes,
    getRakeSchedules,
    updateScheduleStatus,
    getTurnaroundTime
};
