/**
 * Alert Management Page
 * View and manage system alerts
 */

import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    Bell, AlertTriangle, Info, AlertCircle, Check, X,
    Clock, Filter, RefreshCw, Eye, EyeOff, TrendingUp
} from 'lucide-react';

const AlertManagement = () => {
    const [alerts, setAlerts] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState({
        status: 'OPEN',
        severity: '',
        type: ''
    });
    const [selectedAlert, setSelectedAlert] = useState(null);

    useEffect(() => {
        fetchAlerts();
        fetchStats();
    }, [filter]);

    const fetchAlerts = async () => {
        try {
            setLoading(true);
            const endpoint = filter.status === 'OPEN'
                ? '/alerts/events/open'
                : '/alerts/events/history';

            const params = {
                ...filter,
                limit: 50
            };

            const response = await api.get(endpoint, { params });
            setAlerts(response.data.alerts || []);
        } catch (error) {
            console.error('Error fetching alerts:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchStats = async () => {
        try {
            const response = await api.get('/alerts/stats');
            setStats(response.data.stats);
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const handleAcknowledge = async (eventId) => {
        try {
            await api.post(`/alerts/events/${eventId}/acknowledge`, {
                userId: 'current-user' // Replace with actual user ID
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
                resolution: 'Resolved from dashboard'
            });
            fetchAlerts();
        } catch (error) {
            console.error('Error resolving alert:', error);
        }
    };

    const handleSuppress = async (eventId, hours = 1) => {
        try {
            await api.post(`/alerts/events/${eventId}/suppress`, {
                userId: 'current-user',
                durationMs: hours * 60 * 60 * 1000
            });
            fetchAlerts();
        } catch (error) {
            console.error('Error suppressing alert:', error);
        }
    };

    const getSeverityIcon = (severity) => {
        switch (severity) {
            case 'CRITICAL':
                return <AlertCircle className="w-5 h-5 text-red-500" />;
            case 'WARN':
                return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
            case 'INFO':
                return <Info className="w-5 h-5 text-blue-500" />;
            default:
                return <Bell className="w-5 h-5 text-gray-500" />;
        }
    };

    const getSeverityBadge = (severity) => {
        const colors = {
            CRITICAL: 'bg-red-100 text-red-800 border-red-200',
            WARN: 'bg-yellow-100 text-yellow-800 border-yellow-200',
            INFO: 'bg-blue-100 text-blue-800 border-blue-200'
        };
        return colors[severity] || 'bg-gray-100 text-gray-800 border-gray-200';
    };

    const getStatusBadge = (status) => {
        const colors = {
            OPEN: 'bg-red-100 text-red-800',
            ACKED: 'bg-yellow-100 text-yellow-800',
            RESOLVED: 'bg-green-100 text-green-800',
            SUPPRESSED: 'bg-gray-100 text-gray-800'
        };
        return colors[status] || 'bg-gray-100 text-gray-800';
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Alert Management</h1>
                <p className="text-gray-600">Monitor and manage system alerts</p>
            </div>

            {/* Statistics Cards */}
            {stats && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-white rounded-lg shadow p-4 border-l-4 border-blue-500">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-gray-600">Total Alerts</p>
                                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                            </div>
                            <Bell className="w-8 h-8 text-blue-500" />
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow p-4 border-l-4 border-red-500">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-gray-600">Critical</p>
                                <p className="text-2xl font-bold text-gray-900">
                                    {stats.bySeverity?.CRITICAL || 0}
                                </p>
                            </div>
                            <AlertCircle className="w-8 h-8 text-red-500" />
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow p-4 border-l-4 border-yellow-500">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-gray-600">Warnings</p>
                                <p className="text-2xl font-bold text-gray-900">
                                    {stats.bySeverity?.WARN || 0}
                                </p>
                            </div>
                            <AlertTriangle className="w-8 h-8 text-yellow-500" />
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow p-4 border-l-4 border-green-500">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-gray-600">Open Alerts</p>
                                <p className="text-2xl font-bold text-gray-900">
                                    {stats.byStatus?.OPEN || 0}
                                </p>
                            </div>
                            <TrendingUp className="w-8 h-8 text-green-500" />
                        </div>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="bg-white rounded-lg shadow p-4 mb-6">
                <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                        <Filter className="w-5 h-5 text-gray-500" />
                        <span className="font-medium text-gray-700">Filters:</span>
                    </div>

                    <select
                        value={filter.status}
                        onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                        <option value="OPEN">Open</option>
                        <option value="ACKED">Acknowledged</option>
                        <option value="RESOLVED">Resolved</option>
                        <option value="SUPPRESSED">Suppressed</option>
                        <option value="">All Status</option>
                    </select>

                    <select
                        value={filter.severity}
                        onChange={(e) => setFilter({ ...filter, severity: e.target.value })}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                        <option value="">All Severity</option>
                        <option value="CRITICAL">Critical</option>
                        <option value="WARN">Warning</option>
                        <option value="INFO">Info</option>
                    </select>

                    <select
                        value={filter.type}
                        onChange={(e) => setFilter({ ...filter, type: e.target.value })}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                        <option value="">All Types</option>
                        <option value="PORT_CONGESTION">Port Congestion</option>
                        <option value="RAKE_CONGESTION">Rake Congestion</option>
                        <option value="PLANT_STOCK">Plant Stock</option>
                        <option value="VESSEL_DELAY">Vessel Delay</option>
                        <option value="DEMURRAGE">Demurrage</option>
                        <option value="PLAN_DEVIATION">Plan Deviation</option>
                    </select>

                    <button
                        onClick={fetchAlerts}
                        className="ml-auto px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Alerts List */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-gray-500">
                        <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2" />
                        Loading alerts...
                    </div>
                ) : alerts.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                        <Bell className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>No alerts found</p>
                    </div>
                ) : (
                    <div className="divide-y divide-gray-200">
                        {alerts.map(alert => (
                            <div
                                key={alert.eventId}
                                className="p-4 hover:bg-gray-50 transition-colors"
                            >
                                <div className="flex items-start gap-4">
                                    <div className="mt-1">
                                        {getSeverityIcon(alert.severity)}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-4 mb-2">
                                            <div className="flex-1">
                                                <h3 className="font-semibold text-gray-900 mb-1">
                                                    {alert.title}
                                                </h3>
                                                <p className="text-sm text-gray-600 mb-2">
                                                    {alert.message}
                                                </p>
                                            </div>
                                            <div className="flex gap-2">
                                                <span className={`px-2 py-1 rounded text-xs font-medium border ${getSeverityBadge(alert.severity)}`}>
                                                    {alert.severity}
                                                </span>
                                                <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusBadge(alert.status)}`}>
                                                    {alert.status}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 text-xs text-gray-500 mb-3">
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-3 h-3" />
                                                {new Date(alert.firstSeen).toLocaleString()}
                                            </span>
                                            {alert.count > 1 && (
                                                <span className="font-medium">
                                                    Occurred {alert.count} times
                                                </span>
                                            )}
                                            {alert.resourceId && (
                                                <span>Resource: {alert.resourceId}</span>
                                            )}
                                        </div>

                                        {/* Actions */}
                                        {alert.status === 'OPEN' && (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleAcknowledge(alert.eventId)}
                                                    className="px-3 py-1 bg-yellow-600 text-white rounded text-sm hover:bg-yellow-700 flex items-center gap-1"
                                                >
                                                    <Check className="w-3 h-3" />
                                                    Acknowledge
                                                </button>
                                                <button
                                                    onClick={() => handleResolve(alert.eventId)}
                                                    className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 flex items-center gap-1"
                                                >
                                                    <Check className="w-3 h-3" />
                                                    Resolve
                                                </button>
                                                <button
                                                    onClick={() => handleSuppress(alert.eventId, 1)}
                                                    className="px-3 py-1 bg-gray-600 text-white rounded text-sm hover:bg-gray-700 flex items-center gap-1"
                                                >
                                                    <EyeOff className="w-3 h-3" />
                                                    Suppress 1h
                                                </button>
                                                <button
                                                    onClick={() => setSelectedAlert(alert)}
                                                    className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 flex items-center gap-1"
                                                >
                                                    <Eye className="w-3 h-3" />
                                                    Details
                                                </button>
                                            </div>
                                        )}

                                        {alert.status === 'ACKED' && (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleResolve(alert.eventId)}
                                                    className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 flex items-center gap-1"
                                                >
                                                    <Check className="w-3 h-3" />
                                                    Resolve
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Alert Details Modal */}
            {selectedAlert && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="p-6">
                            <div className="flex items-start justify-between mb-4">
                                <h2 className="text-2xl font-bold text-gray-900">Alert Details</h2>
                                <button
                                    onClick={() => setSelectedAlert(null)}
                                    className="text-gray-500 hover:text-gray-700"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <h3 className="font-semibold text-gray-900 mb-2">{selectedAlert.title}</h3>
                                    <p className="text-gray-600">{selectedAlert.message}</p>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-sm text-gray-500">Event ID</p>
                                        <p className="font-mono text-sm">{selectedAlert.eventId}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">Type</p>
                                        <p className="font-medium">{selectedAlert.type.replace(/_/g, ' ')}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">Severity</p>
                                        <span className={`px-2 py-1 rounded text-xs font-medium border ${getSeverityBadge(selectedAlert.severity)}`}>
                                            {selectedAlert.severity}
                                        </span>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">Status</p>
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusBadge(selectedAlert.status)}`}>
                                            {selectedAlert.status}
                                        </span>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">First Seen</p>
                                        <p className="text-sm">{new Date(selectedAlert.firstSeen).toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">Occurrences</p>
                                        <p className="text-sm font-medium">{selectedAlert.count}</p>
                                    </div>
                                </div>

                                {selectedAlert.payload && Object.keys(selectedAlert.payload).length > 0 && (
                                    <div>
                                        <p className="text-sm text-gray-500 mb-2">Additional Details</p>
                                        <pre className="bg-gray-50 p-3 rounded text-xs overflow-x-auto">
                                            {JSON.stringify(selectedAlert.payload, null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AlertManagement;
