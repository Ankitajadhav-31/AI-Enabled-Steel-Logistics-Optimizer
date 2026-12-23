import React, { useState, useEffect } from 'react';
import {
    X, CheckCircle, XCircle, AlertTriangle, Clock, User,
    FileText, TrendingUp, TrendingDown, Shield, Download
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Cell
} from 'recharts';

const ApprovalRequestDetail = ({ requestId, userRole = 'MANAGER', onClose, onUpdate }) => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [comment, setComment] = useState('');
    const [overrideReason, setOverrideReason] = useState('');
    const [showOverride, setShowOverride] = useState(false);

    useEffect(() => {
        fetchDetails();
    }, [requestId]);

    const fetchDetails = async () => {
        setLoading(true);
        try {
            const response = await api.get(`/approval/requests/${requestId}`);
            if (response.data.success) {
                setData(response.data);
            }
        } catch (err) {
            toast.error('Failed to load request details');
        } finally {
            setLoading(false);
        }
    };

    const handleDecision = async (decision) => {
        if (decision === 'OVERRIDE' && !overrideReason.trim()) {
            toast.error('Override reason is required');
            return;
        }

        setSubmitting(true);
        try {
            await api.post(`/approval/requests/${requestId}/decision`, {
                decision,
                comment,
                overrideReason: decision === 'OVERRIDE' ? overrideReason : undefined
            });
            toast.success(`Request ${decision.toLowerCase()}d`);
            if (onUpdate) onUpdate();
            fetchDetails();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Action failed');
        } finally {
            setSubmitting(false);
        }
    };

    const handleApply = async () => {
        setSubmitting(true);
        try {
            await api.post(`/approval/requests/${requestId}/apply`);
            toast.success('Plan version applied successfully');
            if (onUpdate) onUpdate();
            fetchDetails();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to apply');
        } finally {
            setSubmitting(false);
        }
    };

    const formatCurrency = (value) => {
        if (!value) return '₹0';
        if (Math.abs(value) >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
        if (Math.abs(value) >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
        return `₹${value.toLocaleString()}`;
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleString('en-IN');
    };

    if (loading) {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-xl p-8">
                    <Clock className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
                    <p className="mt-2 text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    if (!data) return null;

    const { request, audits, planVersion, baselineVersion } = data;
    const costBreakdown = planVersion?.costBreakdown;
    const baselineCost = baselineVersion?.costBreakdown || request.meta?.baselineCostInr;

    // Prepare waterfall data
    const waterfallData = costBreakdown?.components ?
        Object.entries(costBreakdown.components)
            .filter(([_, v]) => v > 0)
            .map(([key, value]) => ({
                name: key.replace('Inr', '').replace(/([A-Z])/g, ' $1').trim(),
                current: value / 100000,
                baseline: (baselineVersion?.costBreakdown?.components?.[key] || 0) / 100000
            })) : [];

    const canApprove = ['PENDING', 'ESCALATED'].includes(request.status) &&
        request.requiredApprovals?.some(r => r.role === userRole && !r.fulfilled);
    const canApply = request.status === 'APPROVED' && ['ADMIN', 'SUPER_ADMIN'].includes(userRole);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-4 text-white flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold">{request.requestId}</h2>
                        <p className="text-sm text-indigo-200">{request.type} • {request.status}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
                    {/* Request Info */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                        <div className="bg-gray-50 rounded-lg p-4">
                            <h3 className="font-medium text-gray-900 mb-3">Request Details</h3>
                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Submitter</span>
                                    <span className="font-medium">{request.submitter}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Submitted</span>
                                    <span>{formatDate(request.createdAt)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Plan Version</span>
                                    <span>{request.referencePlanVersion}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Priority</span>
                                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${request.priority === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                                            request.priority === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                                                'bg-yellow-100 text-yellow-700'
                                        }`}>{request.priority}</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-gray-50 rounded-lg p-4">
                            <h3 className="font-medium text-gray-900 mb-3">Cost Impact</h3>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-500">Baseline</span>
                                    <span className="font-medium">{formatCurrency(request.meta?.baselineCostInr)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-500">New Cost</span>
                                    <span className="font-medium">{formatCurrency(request.meta?.newCostInr)}</span>
                                </div>
                                <div className="flex justify-between items-center pt-2 border-t">
                                    <span className="text-gray-700 font-medium">Delta</span>
                                    <span className={`text-lg font-bold flex items-center gap-1 ${request.meta?.computedCostDeltaInr > 0 ? 'text-red-600' : 'text-green-600'
                                        }`}>
                                        {request.meta?.computedCostDeltaInr > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                                        {formatCurrency(request.meta?.computedCostDeltaInr)} ({request.meta?.computedCostDeltaPercent?.toFixed(2)}%)
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Description */}
                    <div className="mb-6">
                        <h3 className="font-medium text-gray-900 mb-2">Description</h3>
                        <p className="text-gray-700 bg-gray-50 rounded-lg p-4">{request.description}</p>
                    </div>

                    {/* Policy Results */}
                    {request.policiesApplied?.length > 0 && (
                        <div className="mb-6">
                            <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                                <Shield className="w-5 h-5" />
                                Policy Evaluation
                            </h3>
                            <div className="space-y-2">
                                {request.policiesApplied.map((p, i) => (
                                    <div key={i} className={`p-3 rounded-lg border ${p.result === 'VIOLATION' ? 'bg-red-50 border-red-200' :
                                            p.result === 'ESCALATE' ? 'bg-yellow-50 border-yellow-200' :
                                                'bg-green-50 border-green-200'
                                        }`}>
                                        <div className="flex items-center justify-between">
                                            <span className="font-medium">{p.ruleName}</span>
                                            <span className={`text-xs px-2 py-1 rounded ${p.result === 'VIOLATION' ? 'bg-red-100 text-red-700' :
                                                    p.result === 'ESCALATE' ? 'bg-yellow-100 text-yellow-700' :
                                                        'bg-green-100 text-green-700'
                                                }`}>{p.result}</span>
                                        </div>
                                        <p className="text-sm text-gray-600 mt-1">{p.details}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Cost Waterfall Chart */}
                    {waterfallData.length > 0 && (
                        <div className="mb-6">
                            <h3 className="font-medium text-gray-900 mb-3">Cost Comparison</h3>
                            <ResponsiveContainer width="100%" height={250}>
                                <BarChart data={waterfallData} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis type="number" tickFormatter={(v) => `₹${v}L`} />
                                    <YAxis type="category" dataKey="name" width={100} />
                                    <Tooltip formatter={(v) => `₹${v.toFixed(1)}L`} />
                                    <Bar dataKey="baseline" name="Baseline" fill="#94a3b8" />
                                    <Bar dataKey="current" name="Current" fill="#6366f1" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    {/* Approval Status */}
                    <div className="mb-6">
                        <h3 className="font-medium text-gray-900 mb-3">Approval Status</h3>
                        <div className="space-y-2">
                            {request.requiredApprovals?.map((req, i) => (
                                <div key={i} className={`flex items-center justify-between p-3 rounded-lg ${req.fulfilled ? 'bg-green-50' : 'bg-gray-50'
                                    }`}>
                                    <div className="flex items-center gap-3">
                                        {req.fulfilled ? (
                                            <CheckCircle className="w-5 h-5 text-green-600" />
                                        ) : (
                                            <Clock className="w-5 h-5 text-gray-400" />
                                        )}
                                        <span className="font-medium">{req.role}</span>
                                    </div>
                                    {req.fulfilled ? (
                                        <span className="text-sm text-green-600">
                                            Approved by {req.fulfilledBy?.join(', ')}
                                        </span>
                                    ) : (
                                        <span className="text-sm text-gray-500">{req.count} approval(s) needed</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Approval History */}
                    {request.approvals?.length > 0 && (
                        <div className="mb-6">
                            <h3 className="font-medium text-gray-900 mb-3">Approval History</h3>
                            <div className="space-y-2">
                                {request.approvals.map((a, i) => (
                                    <div key={i} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                                        <div className={`p-1.5 rounded-full ${a.decision === 'APPROVE' ? 'bg-green-100' :
                                                a.decision === 'REJECT' ? 'bg-red-100' : 'bg-yellow-100'
                                            }`}>
                                            {a.decision === 'APPROVE' ? <CheckCircle className="w-4 h-4 text-green-600" /> :
                                                a.decision === 'REJECT' ? <XCircle className="w-4 h-4 text-red-600" /> :
                                                    <AlertTriangle className="w-4 h-4 text-yellow-600" />}
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between">
                                                <span className="font-medium">{a.approver} ({a.userRole})</span>
                                                <span className="text-xs text-gray-500">{formatDate(a.timestamp)}</span>
                                            </div>
                                            <p className="text-sm text-gray-600">{a.decision}: {a.comment}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Decision Form */}
                    {canApprove && (
                        <div className="bg-blue-50 rounded-lg p-4">
                            <h3 className="font-medium text-gray-900 mb-3">Your Decision</h3>
                            <textarea
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                                placeholder="Add a comment (optional)..."
                                className="w-full p-3 border border-gray-300 rounded-lg mb-3 h-20"
                            />

                            {showOverride && (
                                <textarea
                                    value={overrideReason}
                                    onChange={(e) => setOverrideReason(e.target.value)}
                                    placeholder="Override reason (required)..."
                                    className="w-full p-3 border border-yellow-300 rounded-lg mb-3 h-20 bg-yellow-50"
                                />
                            )}

                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => handleDecision('APPROVE')}
                                    disabled={submitting}
                                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
                                >
                                    <CheckCircle className="w-4 h-4" />
                                    Approve
                                </button>
                                <button
                                    onClick={() => handleDecision('REJECT')}
                                    disabled={submitting}
                                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2"
                                >
                                    <XCircle className="w-4 h-4" />
                                    Reject
                                </button>
                                <button
                                    onClick={() => setShowOverride(!showOverride)}
                                    className="px-4 py-2 border border-yellow-500 text-yellow-700 rounded-lg hover:bg-yellow-50"
                                >
                                    Override
                                </button>
                                {showOverride && (
                                    <button
                                        onClick={() => handleDecision('OVERRIDE')}
                                        disabled={submitting || !overrideReason.trim()}
                                        className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700"
                                    >
                                        Confirm Override
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Apply Button */}
                    {canApply && (
                        <div className="bg-green-50 rounded-lg p-4 mt-4">
                            <p className="text-green-700 mb-3">This request has been approved. Apply the plan version to make it live.</p>
                            <button
                                onClick={handleApply}
                                disabled={submitting}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                                Apply Plan Version
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ApprovalRequestDetail;
