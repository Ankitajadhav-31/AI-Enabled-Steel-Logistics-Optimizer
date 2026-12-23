import React, { useState, useEffect } from 'react';
import { X, Upload, AlertTriangle, CheckCircle, Clock, Users } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const SubmitPlanModal = ({ planId, planSnapshot, costBreakdown, baselineCost, onClose, onSubmit }) => {
    const [loading, setLoading] = useState(false);
    const [evaluating, setEvaluating] = useState(false);
    const [description, setDescription] = useState('');
    const [type, setType] = useState('PLAN_SUBMISSION');
    const [policyResults, setPolicyResults] = useState(null);
    const [attachments, setAttachments] = useState([]);

    // Evaluate policies on mount
    useEffect(() => {
        evaluatePolicies();
    }, [planSnapshot, costBreakdown]);

    const evaluatePolicies = async () => {
        setEvaluating(true);
        try {
            const response = await api.post('/approval/evaluate-policies', {
                planSnapshot,
                costBreakdown,
                baselineCost
            });
            if (response.data.success) {
                setPolicyResults(response.data);
            }
        } catch (err) {
            console.error('Policy evaluation failed:', err);
        } finally {
            setEvaluating(false);
        }
    };

    const handleSubmit = async () => {
        if (!description.trim()) {
            toast.error('Please provide a description');
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/approval/requests', {
                type,
                referencePlanId: planId,
                description,
                planSnapshot,
                costBreakdown,
                attachments
            });

            if (response.data.success) {
                toast.success(`Approval request ${response.data.requestId} created`);
                if (onSubmit) onSubmit(response.data);
                onClose();
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to submit request');
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (value) => {
        if (!value) return '₹0';
        if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
        if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
        return `₹${value.toLocaleString()}`;
    };

    const costDelta = costBreakdown?.totalCostInr - (baselineCost || 0);
    const costDeltaPercent = baselineCost ? ((costDelta / baselineCost) * 100).toFixed(2) : 0;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold">Submit Plan for Approval</h2>
                        <p className="text-sm text-blue-200">Plan: {planId}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
                    {/* Cost Summary */}
                    <div className="bg-gray-50 rounded-lg p-4 mb-6">
                        <h3 className="font-medium text-gray-900 mb-3">Cost Summary</h3>
                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <p className="text-sm text-gray-500">Baseline Cost</p>
                                <p className="text-lg font-semibold">{formatCurrency(baselineCost)}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">New Cost</p>
                                <p className="text-lg font-semibold">{formatCurrency(costBreakdown?.totalCostInr)}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">Delta</p>
                                <p className={`text-lg font-semibold ${costDelta > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    {costDelta > 0 ? '+' : ''}{formatCurrency(costDelta)} ({costDeltaPercent}%)
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Policy Check Results */}
                    {evaluating ? (
                        <div className="bg-blue-50 rounded-lg p-4 mb-6 flex items-center gap-3">
                            <Clock className="w-5 h-5 text-blue-600 animate-spin" />
                            <span className="text-blue-700">Evaluating policies...</span>
                        </div>
                    ) : policyResults && (
                        <div className="mb-6">
                            <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                                <Users className="w-5 h-5" />
                                Required Approvals
                            </h3>

                            {policyResults.violations?.length > 0 && (
                                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3">
                                    <div className="flex items-center gap-2 text-red-700 font-medium mb-2">
                                        <AlertTriangle className="w-4 h-4" />
                                        Policy Violations
                                    </div>
                                    <ul className="text-sm text-red-600 space-y-1">
                                        {policyResults.violations.map((v, i) => (
                                            <li key={i}>• {v}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <div className="space-y-2">
                                {policyResults.requiredApprovals?.map((req, i) => (
                                    <div key={i} className="flex items-center justify-between bg-gray-100 rounded-lg p-3">
                                        <div className="flex items-center gap-2">
                                            <CheckCircle className="w-4 h-4 text-gray-400" />
                                            <span className="font-medium">{req.role}</span>
                                        </div>
                                        <span className="text-sm text-gray-600">{req.count} approval(s) required</span>
                                    </div>
                                ))}
                            </div>

                            {policyResults.escalationRole && (
                                <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                    <span className="text-yellow-700 text-sm">
                                        ⚠️ This request will be escalated to {policyResults.escalationRole}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Request Type */}
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Request Type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            className="w-full p-3 border border-gray-300 rounded-lg"
                        >
                            <option value="PLAN_SUBMISSION">Plan Submission</option>
                            <option value="EXCEPTION">Exception Request</option>
                            <option value="CONTINGENCY">Contingency Plan</option>
                        </select>
                    </div>

                    {/* Description */}
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Description *</label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Describe the changes and reason for submission..."
                            className="w-full p-3 border border-gray-300 rounded-lg h-32 resize-none"
                        />
                    </div>

                    {/* Attachments */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Attachments (Optional)</label>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
                            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                            <p className="text-sm text-gray-500">Drag files here or click to upload</p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-gray-200 p-4 flex justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading || !description.trim()}
                        className={`px-6 py-2 rounded-lg font-medium flex items-center gap-2 ${loading || !description.trim()
                                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                : 'bg-blue-600 text-white hover:bg-blue-700'
                            }`}
                    >
                        {loading ? 'Submitting...' : 'Submit for Approval'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SubmitPlanModal;
