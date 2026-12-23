/**
 * Match Dashboard Component
 * Shows per-plan match list with quick actions
 */

import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    Ship, Clock, AlertTriangle, Check, X, RefreshCw,
    ChevronRight, Filter, Download
} from 'lucide-react';

const MatchDashboard = ({ planId, versionId }) => {
    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState({ status: '' });
    const [selectedMatch, setSelectedMatch] = useState(null);

    useEffect(() => {
        fetchMatches();
    }, [planId, versionId, filter]);

    const fetchMatches = async () => {
        try {
            setLoading(true);
            const params = { ...filter };
            if (planId) params.planId = planId;
            if (versionId) params.versionId = versionId;

            const response = await api.get('/reconcile/matches', { params });
            setMatches(response.data.matches || []);
        } catch (error) {
            console.error('Error fetching matches:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (matchId, action) => {
        try {
            await api.post(`/reconcile/matches/${matchId}/apply`, {
                action,
                note: `${action} from dashboard`
            });
            fetchMatches();
        } catch (error) {
            console.error('Error applying action:', error);
        }
    };

    const getStatusBadge = (status) => {
        const colors = {
            PENDING_RECONCILE: 'bg-yellow-100 text-yellow-800',
            RECONCILED: 'bg-green-100 text-green-800',
            DISPUTED: 'bg-red-100 text-red-800',
            ADJUSTED: 'bg-blue-100 text-blue-800'
        };
        return colors[status] || 'bg-gray-100 text-gray-800';
    };

    const getRootCauseBadge = (cause) => {
        const colors = {
            ETA_DRIFT: 'bg-orange-100 text-orange-800',
            UNLOADING_RATE: 'bg-purple-100 text-purple-800',
            RAKE_SHORTAGE: 'bg-red-100 text-red-800',
            DIVERT: 'bg-blue-100 text-blue-800',
            WEATHER: 'bg-cyan-100 text-cyan-800'
        };
        return colors[cause] || 'bg-gray-100 text-gray-800';
    };

    const formatCurrency = (value) => {
        if (!value) return '₹0';
        return `₹${(value / 100000).toFixed(1)}L`;
    };

    const formatHours = (hours) => {
        if (!hours) return '0h';
        return `${hours > 0 ? '+' : ''}${hours.toFixed(1)}h`;
    };

    return (
        <div className="bg-white rounded-lg shadow">
            {/* Header */}
            <div className="p-4 border-b flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Reconciliation Matches</h2>
                <div className="flex items-center gap-3">
                    <select
                        value={filter.status}
                        onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                        className="px-3 py-1.5 border rounded-lg text-sm"
                    >
                        <option value="">All Status</option>
                        <option value="PENDING_RECONCILE">Pending</option>
                        <option value="RECONCILED">Reconciled</option>
                        <option value="DISPUTED">Disputed</option>
                    </select>
                    <button
                        onClick={fetchMatches}
                        className="p-2 text-gray-500 hover:text-gray-700"
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Matches List */}
            <div className="divide-y">
                {loading ? (
                    <div className="p-8 text-center text-gray-500">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                        Loading matches...
                    </div>
                ) : matches.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                        <Ship className="w-10 h-10 mx-auto mb-2 opacity-50" />
                        No matches found
                    </div>
                ) : (
                    matches.map(match => (
                        <div key={match.matchId} className="p-4 hover:bg-gray-50">
                            <div className="flex items-start justify-between">
                                <div className="flex items-start gap-4">
                                    <div className="p-2 bg-blue-100 rounded-lg">
                                        <Ship className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="font-semibold text-gray-900">
                                                {match.vesselId}
                                            </span>
                                            <span className="text-sm text-gray-500">
                                                {match.voyageNo}
                                            </span>
                                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadge(match.status)}`}>
                                                {match.status.replace('_', ' ')}
                                            </span>
                                        </div>

                                        {/* Metrics */}
                                        <div className="flex items-center gap-4 text-sm text-gray-600 mb-2">
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-3 h-3" />
                                                ETA Drift: {formatHours(match.deltas?.etaDriftHours)}
                                            </span>
                                            <span>
                                                Tons: {match.actual?.actualTons?.toLocaleString() || 0} / {match.planned?.plannedTons?.toLocaleString() || 0}
                                            </span>
                                            <span className={match.deltas?.costDeltaInr > 0 ? 'text-red-600' : 'text-green-600'}>
                                                Cost Delta: {formatCurrency(match.deltas?.costDeltaInr)}
                                            </span>
                                        </div>

                                        {/* Root Causes */}
                                        <div className="flex gap-1">
                                            {match.rootCauses?.map(cause => (
                                                <span
                                                    key={cause}
                                                    className={`px-2 py-0.5 rounded text-xs ${getRootCauseBadge(cause)}`}
                                                >
                                                    {cause.replace('_', ' ')}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-2">
                                    {match.status === 'PENDING_RECONCILE' && (
                                        <>
                                            <button
                                                onClick={() => handleAction(match.matchId, 'ACCEPT')}
                                                className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 flex items-center gap-1"
                                            >
                                                <Check className="w-3 h-3" />
                                                Accept
                                            </button>
                                            <button
                                                onClick={() => handleAction(match.matchId, 'DISPUTE')}
                                                className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700 flex items-center gap-1"
                                            >
                                                <X className="w-3 h-3" />
                                                Dispute
                                            </button>
                                        </>
                                    )}
                                    <button
                                        onClick={() => setSelectedMatch(match)}
                                        className="p-1 text-gray-400 hover:text-gray-600"
                                    >
                                        <ChevronRight className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default MatchDashboard;
