import { useState, useEffect } from 'react';
import api from '../services/api';

export const useDashboard = () => {
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            setLoading(true);
            const response = await api.get('/dashboard/overview');
            setDashboardData(response.data.data || {});
            setError(null);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch dashboard data');
            console.error('Error fetching dashboard:', err);
        } finally {
            setLoading(false);
        }
    };

    const getRecentActivity = async () => {
        try {
            const response = await api.get('/dashboard/recent-activity');
            return response.data.data || [];
        } catch (err) {
            console.error('Error fetching recent activity:', err);
            return [];
        }
    };

    const getVesselAnalytics = async () => {
        try {
            const response = await api.get('/dashboard/vessel-analytics');
            return response.data.data || {};
        } catch (err) {
            console.error('Error fetching vessel analytics:', err);
            return {};
        }
    };

    return {
        dashboardData,
        loading,
        error,
        fetchDashboardData,
        getRecentActivity,
        getVesselAnalytics
    };
};
