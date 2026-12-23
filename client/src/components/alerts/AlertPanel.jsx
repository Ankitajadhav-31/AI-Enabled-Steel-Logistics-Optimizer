/**
 * Alert Panel Component
 * Dropdown panel showing recent alerts
 */

import React, { useState, useEffect } from 'react';
import { X, Filter } from 'lucide-react';
import AlertCard from './AlertCard';
import api from '../../services/api';

const AlertPanel = ({ isOpen, onClose }) => {
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState({ severity: 'ALL', type: 'ALL' });

    useEffect(() => {
        if (isOpen) {
            fetchAlerts();
        }
    }, [isOpen, filter]);

    const fetchAlerts = async () => {
        setLoading(true);
        try {
            const params = { limit: 20 };
            if (filter.severity !== 'ALL') params.severity = filter.severity;
            if (filter.type !== 'ALL') params.type = filter.type;

            const response = await api.get('/alerts/events/open', { params });
            setAlerts(response.data.alerts || []);
        } catch (error) {
            console.error('Error fetching alerts:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAcknowledge = async (eventId) => {
        try {
            await api.post(`/alerts/events/${eventId}/acknowledge`, {
                userId: 'current-user'
            });
            fetchAlerts();
        } catch (error) {
            console.error('Error acknowledging alert:', error);
        }
    };

    const handleResolve = async (eventId) => {
        try {
            await api.post(`/alerts/events/${eventId}/resolve`, {
                userId: 'current-user',
                resolution: 'Resolved from UI'
            });
            fetchAlerts();
        } catch (error) {
            console.error('Error resolving alert:', error);
        }
    };

    const handleSuppress = async (eventId) => {
        try {
            await api.post(`/alerts/events/${eventId}/suppress`, {
                userId: 'current-user',
                durationMs: 60 * 60 * 1000 // 1 hour
            });
            fetchAlerts();
        } catch (error) {
            console.error('Error suppressing alert:', error);
        }
    };

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black bg-opacity-25 z-40"
                onClick={onClose}
            />

            {/* Panel */}
            <div className="fixed right-0 top-0 h-full w-full max-w-2xl bg-white shadow-2xl z-50 overflow-hidden flex flex-col">
                {/* Header */}
                <div className="bg-gray-50 border-b border-gray-200 p-4 flex items-center justify-between">
                    <h2 className="text-xl font-semibold text-gray-900">System Alerts</h2>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Filters */}
                <div className="bg-white border-b border-gray-200 p-4">
                    <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                            <Filter size={16} className="text-gray-500" />
                            <span className="text-sm font-medium text-gray-700">Filters:</span>
                        </div>
                        <select
                            value={filter.severity}
                            onChange={(e) => setFilter({ ...filter, severity: e.target.value })}
                            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                            <option value="ALL">All Severities</option>
                            <option value="CRITICAL">Critical</option>
                            <option value="WARN">Warning</option>
                            <option value="INFO">Info</option>
                        </select>
                        <select
                            value={filter.type}
                            onChange={(e) => setFilter({ ...filter, type: e.target.value })}
                            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                            <option value="ALL">All Types</option>
                            <option value="PORT_CONGESTION">Port Congestion</option>
                            <option value="RAKE_CONGESTION">Rake Congestion</option>
                            <option value="PLANT_STOCK">Plant Stock</option>
                            <option value="VESSEL_DELAY">Vessel Delay</option>
                            <option value="DEMURRAGE">Demurrage</option>
                            <option value="PLAN_DEVIATION">Plan Deviation</option>
                        </select>
                    </div>
                </div>

                {/* Alert List */}
                <div className="flex-1 overflow-y-auto p-4">
                    {loading ? (
                        <div className="flex items-center justify-center h-32">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                        </div>
                    ) : alerts.length === 0 ? (
                        <div className="text-center py-12">
                            <p className="text-gray-500">No alerts found</p>
                        </div>
                    ) : (
                        alerts.map((alert) => (
                            <AlertCard
                                key={alert.eventId}
                                alert={alert}
                                onAcknowledge={handleAcknowledge}
                                onResolve={handleResolve}
                                onSuppress={handleSuppress}
                            />
                        ))
                    )}
                </div>

                {/* Footer */}
                <div className="bg-gray-50 border-t border-gray-200 p-4">
                    <button
                        onClick={() => window.location.href = '/admin/alerts'}
                        className="w-full px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                    >
                        View All Alerts
                    </button>
                </div>
            </div>
        </>
    );
};

export default AlertPanel;
