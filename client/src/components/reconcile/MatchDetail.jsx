/**
 * Match Detail Component
 * Side-by-side planned vs actual timeline
 */

import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    Ship, Clock, Calendar, Package, DollarSign,
    AlertTriangle, Check, X, RefreshCw, Upload, FileText
} from 'lucide-react';

const MatchDetail = ({ matchId, onClose, onUpdate }) => {
    const [match, setMatch] = useState(null);
    const [executionRecords, setExecutionRecords] = useState([]);
    const [dispute, setDispute] = useState(null);
    const [loading, setLoading] = useState(true);
    const [recalcParams, setRecalcParams] = useState({ rateOverrideInr: '', freeDays: '' });
    const [showRecalc, setShowRecalc] = useState(false);

    useEffect(() => {
        if (matchId) fetchMatchDetail();
    }, [matchId]);

    const fetchMatchDetail = async () => {
        try {
            setLoading(true);
            const response = await api.get(`/reconcile/matches/${matchId}`);
            setMatch(response.data.match);
            setExecutionRecords(response.data.executionRecords || []);
            setDispute(response.data.dispute);
        } catch (error) {
            console.error('Error fetching match:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (action) => {
        try {
            await api.post(`/reconcile/matches/${matchId}/apply`, {
                action,
                note: `${action} from detail view`
            });
            fetchMatchDetail();
            if (onUpdate) onUpdate();
        } catch (error) {
            console.error('Error:', error);
            alert('Error: ' + (error.response?.data?.error || error.message));
        }
    };

    const handleRecalcDemurrage = async () => {
        try {
            const params = {};
            if (recalcParams.rateOverrideInr) params.rateOverrideInr = parseFloat(recalcParams.rateOverrideInr);
            if (recalcParams.freeDays) params.freeDays = parseFloat(recalcParams.freeDays);

            await api.post(`/reconcile/matches/${matchId}/recalc-demurrage`, params);
            fetchMatchDetail();
            setShowRecalc(false);
            if (onUpdate) onUpdate();
        } catch (error) {
            console.error('Error:', error);
            alert('Error: ' + (error.response?.data?.error || error.message));
        }
    };

    const formatDate = (date) => {
        if (!date) return '-';
        return new Date(date).toLocaleString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    };

    const formatCurrency = (val) => val ? `₹${val.toLocaleString('en-IN')}` : '₹0';

    if (loading) {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-8">
                    <RefreshCw className="w-8 h-8 animate-spin mx-auto text-blue-600" />
                    <p className="mt-2 text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    if (!match) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="p-4 border-b flex items-center justify-between sticky top-0 bg-white">
                    <div className="flex items-center gap-3">
                        <Ship className="w-6 h-6 text-blue-600" />
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">{match.vesselId}</h2>
                            <p className="text-sm text-gray-500">{match.voyageNo} • {match.matchId}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="p-6">
                    {/* Status Badge */}
                    <div className="mb-6">
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${match.status === 'RECONCILED' ? 'bg-green-100 text-green-800' :
                            match.status === 'DISPUTED' ? 'bg-red-100 text-red-800' :
                                'bg-yellow-100 text-yellow-800'
                            }`}>
                            {match.status}
                        </span>
                    </div>

                    {/* Timeline Comparison */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                        {/* Planned */}
                        <div className="bg-blue-50 rounded-lg p-4">
                            <h3 className="font-semibold text-blue-800 mb-4 flex items-center gap-2">
                                <Calendar className="w-4 h-4" />
                                Planned
                            </h3>
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-600">ETA</span>
                                    <span className="font-medium">{formatDate(match.planned?.eta)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Start Discharge</span>
                                    <span className="font-medium">{formatDate(match.planned?.plannedStart)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">End Discharge</span>
                                    <span className="font-medium">{formatDate(match.planned?.plannedEnd)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Tonnage</span>
                                    <span className="font-medium">{match.planned?.plannedTons?.toLocaleString()} MT</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Rakes</span>
                                    <span className="font-medium">{match.planned?.plannedRakes}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Demurrage</span>
                                    <span className="font-medium">{formatCurrency(match.planned?.plannedDemurrageInr)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Actual */}
                        <div className="bg-green-50 rounded-lg p-4">
                            <h3 className="font-semibold text-green-800 mb-4 flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                Actual
                            </h3>
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Arrival</span>
                                    <span className="font-medium">{formatDate(match.actual?.arrivalAt)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Start Discharge</span>
                                    <span className="font-medium">{formatDate(match.actual?.startDischargeAt)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">End Discharge</span>
                                    <span className="font-medium">{formatDate(match.actual?.endDischargeAt)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Tonnage</span>
                                    <span className="font-medium">{match.actual?.actualTons?.toLocaleString()} MT</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Rakes</span>
                                    <span className="font-medium">{match.actual?.actualRakes}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Demurrage</span>
                                    <span className="font-medium">{formatCurrency(match.actual?.demurrageInr)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Deltas */}
                    <div className="bg-gray-50 rounded-lg p-4 mb-6">
                        <h3 className="font-semibold text-gray-800 mb-4">Variance Analysis</h3>
                        <div className="grid grid-cols-4 gap-4">
                            <div className="text-center">
                                <p className={`text-2xl font-bold ${Math.abs(match.deltas?.etaDriftHours) > 8 ? 'text-red-600' : 'text-green-600'}`}>
                                    {match.deltas?.etaDriftHours?.toFixed(1) || 0}h
                                </p>
                                <p className="text-xs text-gray-500">ETA Drift</p>
                            </div>
                            <div className="text-center">
                                <p className="text-2xl font-bold text-gray-800">
                                    {match.deltas?.dischargeHours?.toFixed(1) || 0}h
                                </p>
                                <p className="text-xs text-gray-500">Discharge Duration</p>
                            </div>
                            <div className="text-center">
                                <p className={`text-2xl font-bold ${match.deltas?.tonDelta !== 0 ? 'text-orange-600' : 'text-green-600'}`}>
                                    {match.deltas?.tonDelta?.toLocaleString() || 0}
                                </p>
                                <p className="text-xs text-gray-500">Ton Delta</p>
                            </div>
                            <div className="text-center">
                                <p className={`text-2xl font-bold ${match.deltas?.costDeltaInr > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    {formatCurrency(match.deltas?.costDeltaInr)}
                                </p>
                                <p className="text-xs text-gray-500">Cost Delta</p>
                            </div>
                        </div>
                    </div>

                    {/* Root Causes */}
                    {match.rootCauses?.length > 0 && (
                        <div className="mb-6">
                            <h3 className="font-semibold text-gray-800 mb-2">Root Causes</h3>
                            <div className="flex gap-2">
                                {match.rootCauses.map(cause => (
                                    <span key={cause} className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-sm">
                                        {cause.replace('_', ' ')}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Execution Records */}
                    {executionRecords.length > 0 && (
                        <div className="mb-6">
                            <h3 className="font-semibold text-gray-800 mb-2">Execution Records</h3>
                            <div className="bg-gray-50 rounded-lg overflow-hidden">
                                <table className="min-w-full text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Event</th>
                                            <th className="px-3 py-2 text-left">Time</th>
                                            <th className="px-3 py-2 text-left">Source</th>
                                            <th className="px-3 py-2 text-left">Tons</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {executionRecords.map(record => (
                                            <tr key={record.recordId}>
                                                <td className="px-3 py-2">{record.eventType}</td>
                                                <td className="px-3 py-2">{formatDate(record.eventAt)}</td>
                                                <td className="px-3 py-2">{record.source}</td>
                                                <td className="px-3 py-2">{record.measuredTons?.toLocaleString() || '-'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Recalculate Demurrage */}
                    {showRecalc && (
                        <div className="mb-6 p-4 bg-yellow-50 rounded-lg">
                            <h3 className="font-semibold text-gray-800 mb-3">Recalculate Demurrage</h3>
                            <div className="grid grid-cols-2 gap-4 mb-3">
                                <div>
                                    <label className="text-sm text-gray-600">Rate Override (INR/day)</label>
                                    <input
                                        type="number"
                                        value={recalcParams.rateOverrideInr}
                                        onChange={(e) => setRecalcParams({ ...recalcParams, rateOverrideInr: e.target.value })}
                                        className="w-full px-3 py-2 border rounded"
                                        placeholder="500000"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm text-gray-600">Free Days</label>
                                    <input
                                        type="number"
                                        value={recalcParams.freeDays}
                                        onChange={(e) => setRecalcParams({ ...recalcParams, freeDays: e.target.value })}
                                        className="w-full px-3 py-2 border rounded"
                                        placeholder="3"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={handleRecalcDemurrage}
                                    className="px-4 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-700"
                                >
                                    Recalculate
                                </button>
                                <button
                                    onClick={() => setShowRecalc(false)}
                                    className="px-4 py-2 text-gray-600 hover:text-gray-800"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex justify-between items-center pt-4 border-t">
                        <button
                            onClick={() => setShowRecalc(!showRecalc)}
                            className="px-4 py-2 text-yellow-600 hover:text-yellow-800 flex items-center gap-2"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Recalc Demurrage
                        </button>

                        {match.status === 'PENDING_RECONCILE' && (
                            <div className="flex gap-2">
                                <button
                                    onClick={() => handleAction('ACCEPT')}
                                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-2"
                                >
                                    <Check className="w-4 h-4" />
                                    Accept
                                </button>
                                <button
                                    onClick={() => handleAction('DISPUTE')}
                                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 flex items-center gap-2"
                                >
                                    <AlertTriangle className="w-4 h-4" />
                                    Dispute
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MatchDetail;
