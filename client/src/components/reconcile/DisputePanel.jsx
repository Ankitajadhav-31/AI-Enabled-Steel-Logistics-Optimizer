/**
 * Dispute Panel Component
 * View and manage disputes
 */

import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    AlertTriangle, MessageSquare, Upload, Check, X,
    Clock, RefreshCw, ChevronDown, ChevronUp
} from 'lucide-react';

const DisputePanel = ({ matchId }) => {
    const [disputes, setDisputes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedDispute, setExpandedDispute] = useState(null);
    const [newComment, setNewComment] = useState('');
    const [resolveForm, setResolveForm] = useState({ acceptedAmount: '', resolution: '' });

    useEffect(() => {
        fetchDisputes();
    }, [matchId]);

    const fetchDisputes = async () => {
        try {
            setLoading(true);
            const params = matchId ? { matchId } : {};
            const response = await api.get('/reconcile/disputes', { params });
            setDisputes(response.data.disputes || []);
        } catch (error) {
            console.error('Error fetching disputes:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleResolve = async (disputeId) => {
        try {
            await api.post(`/reconcile/disputes/${disputeId}/resolve`, {
                resolution: resolveForm.resolution,
                acceptedAmount: parseFloat(resolveForm.acceptedAmount) || 0
            });
            fetchDisputes();
            setResolveForm({ acceptedAmount: '', resolution: '' });
        } catch (error) {
            console.error('Error resolving dispute:', error);
            alert('Error: ' + (error.response?.data?.error || error.message));
        }
    };

    const formatDate = (date) => {
        if (!date) return '-';
        return new Date(date).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    };

    const formatCurrency = (val) => val ? `₹${val.toLocaleString('en-IN')}` : '₹0';

    const getStatusColor = (status) => {
        const colors = {
            OPEN: 'bg-yellow-100 text-yellow-800',
            UNDER_REVIEW: 'bg-blue-100 text-blue-800',
            ESCALATED: 'bg-red-100 text-red-800',
            RESOLVED: 'bg-green-100 text-green-800',
            REJECTED: 'bg-gray-100 text-gray-800'
        };
        return colors[status] || 'bg-gray-100 text-gray-800';
    };

    if (loading) {
        return (
            <div className="bg-white rounded-lg shadow p-8 text-center">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-gray-400" />
                <p className="text-gray-500">Loading disputes...</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-lg shadow">
            <div className="p-4 border-b flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-500" />
                    Disputes
                </h3>
                <button onClick={fetchDisputes} className="p-2 text-gray-500 hover:text-gray-700">
                    <RefreshCw className="w-4 h-4" />
                </button>
            </div>

            {disputes.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                    <AlertTriangle className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    No disputes found
                </div>
            ) : (
                <div className="divide-y">
                    {disputes.map(dispute => (
                        <div key={dispute.disputeId} className="p-4">
                            {/* Dispute Header */}
                            <div
                                className="flex items-start justify-between cursor-pointer"
                                onClick={() => setExpandedDispute(
                                    expandedDispute === dispute.disputeId ? null : dispute.disputeId
                                )}
                            >
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="font-medium text-gray-900">{dispute.disputeId}</span>
                                        <span className={`px-2 py-0.5 rounded text-xs ${getStatusColor(dispute.status)}`}>
                                            {dispute.status}
                                        </span>
                                        <span className="text-xs text-gray-500">{dispute.type}</span>
                                    </div>
                                    <p className="text-sm text-gray-600">{dispute.reason}</p>
                                    <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                                        <span>Claimed: {formatCurrency(dispute.claimedAmount)}</span>
                                        <span>Disputed: {formatCurrency(dispute.disputedAmount)}</span>
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            {formatDate(dispute.raisedAt)}
                                        </span>
                                    </div>
                                </div>
                                {expandedDispute === dispute.disputeId ? (
                                    <ChevronUp className="w-5 h-5 text-gray-400" />
                                ) : (
                                    <ChevronDown className="w-5 h-5 text-gray-400" />
                                )}
                            </div>

                            {/* Expanded Content */}
                            {expandedDispute === dispute.disputeId && (
                                <div className="mt-4 pt-4 border-t">
                                    {/* Comments */}
                                    {dispute.comments?.length > 0 && (
                                        <div className="mb-4">
                                            <h4 className="text-sm font-medium text-gray-700 mb-2">Comments</h4>
                                            <div className="space-y-2">
                                                {dispute.comments.map((comment, i) => (
                                                    <div key={i} className="bg-gray-50 rounded p-3 text-sm">
                                                        <div className="flex justify-between mb-1">
                                                            <span className="font-medium">{comment.user}</span>
                                                            <span className="text-xs text-gray-500">
                                                                {formatDate(comment.timestamp)}
                                                            </span>
                                                        </div>
                                                        <p className="text-gray-600">{comment.comment}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Evidence Files */}
                                    {dispute.evidenceFiles?.length > 0 && (
                                        <div className="mb-4">
                                            <h4 className="text-sm font-medium text-gray-700 mb-2">Evidence Files</h4>
                                            <div className="flex flex-wrap gap-2">
                                                {dispute.evidenceFiles.map((file, i) => (
                                                    <span key={i} className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs">
                                                        {file}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Resolution (if resolved) */}
                                    {dispute.status === 'RESOLVED' && (
                                        <div className="mb-4 p-3 bg-green-50 rounded">
                                            <h4 className="text-sm font-medium text-green-800 mb-1">Resolution</h4>
                                            <p className="text-sm text-green-700">{dispute.resolution}</p>
                                            <p className="text-sm text-green-600 mt-1">
                                                Accepted Amount: {formatCurrency(dispute.acceptedAmount)}
                                            </p>
                                            <p className="text-xs text-green-500 mt-1">
                                                Resolved by {dispute.resolvedBy} on {formatDate(dispute.resolvedAt)}
                                            </p>
                                        </div>
                                    )}

                                    {/* Resolve Form (if open) */}
                                    {['OPEN', 'UNDER_REVIEW', 'ESCALATED'].includes(dispute.status) && (
                                        <div className="p-3 bg-gray-50 rounded">
                                            <h4 className="text-sm font-medium text-gray-700 mb-2">Resolve Dispute</h4>
                                            <div className="grid grid-cols-2 gap-3 mb-3">
                                                <div>
                                                    <label className="text-xs text-gray-500">Accepted Amount (INR)</label>
                                                    <input
                                                        type="number"
                                                        value={resolveForm.acceptedAmount}
                                                        onChange={(e) => setResolveForm({
                                                            ...resolveForm,
                                                            acceptedAmount: e.target.value
                                                        })}
                                                        className="w-full px-2 py-1 border rounded text-sm"
                                                        placeholder="Enter amount"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-xs text-gray-500">Resolution Notes</label>
                                                    <input
                                                        type="text"
                                                        value={resolveForm.resolution}
                                                        onChange={(e) => setResolveForm({
                                                            ...resolveForm,
                                                            resolution: e.target.value
                                                        })}
                                                        className="w-full px-2 py-1 border rounded text-sm"
                                                        placeholder="Resolution notes"
                                                    />
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleResolve(dispute.disputeId)}
                                                className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 flex items-center gap-1"
                                            >
                                                <Check className="w-3 h-3" />
                                                Resolve
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default DisputePanel;
