import { useState, useEffect } from 'react';
import api from '../services/api';

export const useOperations = () => {
    const [stats, setStats] = useState(null);
    const [recentActivities, setRecentActivities] = useState([]);
    const [pendingUpdates, setPendingUpdates] = useState([]);
    const [exceptions, setExceptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchAllData();
    }, []);

    const fetchAllData = async () => {
        await Promise.all([
            fetchStats(),
            fetchRecentActivities(),
            fetchPendingUpdates(),
            fetchExceptions()
        ]);
    };

    const fetchStats = async () => {
        try {
            setLoading(true);
            const response = await api.get('/operations/stats');
            setStats(response.data.data);
            setError(null);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch stats');
            console.error('Error fetching stats:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchRecentActivities = async (limit = 20) => {
        try {
            const response = await api.get(`/operations/activities?limit=${limit}`);
            setRecentActivities(response.data.data || []);
        } catch (err) {
            console.error('Error fetching recent activities:', err);
        }
    };

    const fetchPendingUpdates = async () => {
        try {
            const response = await api.get('/operations/pending');
            setPendingUpdates(response.data.data || []);
        } catch (err) {
            console.error('Error fetching pending updates:', err);
        }
    };

    const fetchExceptions = async (resolved = false) => {
        try {
            const response = await api.get(`/operations/exceptions?resolved=${resolved}`);
            setExceptions(response.data.data || []);
        } catch (err) {
            console.error('Error fetching exceptions:', err);
        }
    };

    const submitStatusUpdate = async (updateData) => {
        try {
            const response = await api.post('/operations/update', updateData);
            await fetchRecentActivities();
            await fetchPendingUpdates();
            await fetchStats();
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to submit status update');
        }
    };

    const reportException = async (exceptionData) => {
        try {
            const response = await api.post('/operations/exception', exceptionData);
            await fetchExceptions();
            await fetchRecentActivities();
            await fetchStats();
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to report exception');
        }
    };

    const resolveException = async (id, resolution) => {
        try {
            const response = await api.put(`/operations/exceptions/${id}/resolve`, { resolution });
            await fetchExceptions();
            await fetchStats();
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to resolve exception');
        }
    };

    return {
        stats,
        recentActivities,
        pendingUpdates,
        exceptions,
        loading,
        error,
        fetchStats,
        fetchRecentActivities,
        fetchPendingUpdates,
        fetchExceptions,
        submitStatusUpdate,
        reportException,
        resolveException
    };
};
