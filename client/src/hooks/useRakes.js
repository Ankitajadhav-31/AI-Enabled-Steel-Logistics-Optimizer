import { useState, useEffect } from 'react';
import api from '../services/api';

export const useRakes = () => {
    const [rakes, setRakes] = useState([]);
    const [rakeStats, setRakeStats] = useState(null);
    const [activeMovements, setActiveMovements] = useState([]);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchAllData();
    }, []);

    const fetchAllData = async () => {
        await Promise.all([
            fetchRakes(),
            fetchRakeStats(),
            fetchActiveMovements(),
            fetchPendingRequests()
        ]);
    };

    const fetchRakes = async () => {
        try {
            setLoading(true);
            const response = await api.get('/rakes');
            setRakes(response.data.data || response.data.rakes || []);
            setError(null);
        } catch (err) {
            // Silently fail and return empty array for rakes
            console.log('Rakes not available, using empty array');
            setRakes([]);
            setError(null); // Don't show error to user
        } finally {
            setLoading(false);
        }
    };

    const fetchRakeStats = async () => {
        try {
            const response = await api.get('/rakes/stats');
            setRakeStats(response.data.data);
        } catch (err) {
            console.log('Rake stats not available');
            setRakeStats({ total: 0, available: 0, inUse: 0 });
        }
    };

    const fetchActiveMovements = async () => {
        try {
            const response = await api.get('/rakes/movements');
            setActiveMovements(response.data.data || []);
        } catch (err) {
            console.log('Active movements not available');
            setActiveMovements([]);
        }
    };

    const fetchPendingRequests = async () => {
        try {
            const response = await api.get('/rake-requests/pending');
            setPendingRequests(response.data.data || []);
        } catch (err) {
            console.log('Pending requests not available');
            setPendingRequests([]);
        }
    };

    const createRake = async (rakeData) => {
        try {
            const response = await api.post('/rakes', rakeData);
            setRakes(prev => [...prev, response.data.data]);
            await fetchRakeStats();
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to create rake');
        }
    };

    const updateRakeStatus = async (id, statusData) => {
        try {
            const response = await api.put(`/rakes/${id}/status`, statusData);
            setRakes(prev => prev.map(rake => rake._id === id ? response.data.data : rake));
            await fetchRakeStats();
            await fetchActiveMovements();
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to update rake status');
        }
    };

    const updateRakeLocation = async (id, locationData) => {
        try {
            const response = await api.put(`/rakes/${id}/location`, locationData);
            setRakes(prev => prev.map(rake => rake._id === id ? response.data.data : rake));
            await fetchActiveMovements();
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to update rake location');
        }
    };

    const approveRequest = async (id, data) => {
        try {
            const response = await api.post(`/rake-requests/${id}/approve`, data);
            setPendingRequests(prev => prev.filter(req => req._id !== id));
            await fetchRakes();
            await fetchRakeStats();
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to approve request');
        }
    };

    const rejectRequest = async (id, reason) => {
        try {
            const response = await api.post(`/rake-requests/${id}/reject`, { reason });
            setPendingRequests(prev => prev.filter(req => req._id !== id));
            return response.data.data;
        } catch (err) {
            throw new Error(err.response?.data?.message || 'Failed to reject request');
        }
    };

    return {
        rakes,
        rakeStats,
        activeMovements,
        pendingRequests,
        loading,
        error,
        fetchRakes,
        fetchRakeStats,
        fetchActiveMovements,
        fetchPendingRequests,
        createRake,
        updateRakeStatus,
        updateRakeLocation,
        approveRequest,
        rejectRequest
    };
};
