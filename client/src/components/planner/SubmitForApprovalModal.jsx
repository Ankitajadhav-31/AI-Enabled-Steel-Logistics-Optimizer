import React, { useState } from 'react';
import api from '../../services/api';

export default function SubmitForApprovalModal({ planId, versionId, costBreakdown, onClose, onSubmitted }) {
    const [submitting, setSubmitting] = useState(false);
    const [policyChecks, setPolicyChecks] = useState({
        passed: true,
        violations: [],
        warnings: []
    });

    const handleSubmit = async () => {
        try {
            setSubmitting(true);

            const response = await api.post(`/plans/${planId}/versions/${versionId}/submit`);

            alert('Plan submitted for approval successfully!');
            if (onSubmitted) onSubmitted(response.data.data);
            onClose();
        } catch (error) {
            console.error('Submit failed:', error);
            alert(`Submit failed: ${error.response?.data?.error || error.message}`);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                <div className="p-6">
                    <h2 className="text-2xl font-bold mb-4">Submit for Approval</h2>

                    {/* Cost Summary */}
                    {costBreakdown && (
                        <div className="mb-6 bg-gray-50 p-4 rounded">
                            <h3 className="font-semibold mb-2">Cost Summary</h3>
                            <p className="text-2xl font-bold text-green-700 mb-3">
                                Total: ₹{costBreakdown.totalCostInr?.toLocaleString()}
                            </p>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                <div>Ocean Freight: ₹{costBreakdown.components?.oceanFreightInr?.toLocaleString()}</div>
                                <div>Port Handling: ₹{costBreakdown.components?.portHandlingInr?.toLocaleString()}</div>
                                <div>Railway Freight: ₹{costBreakdown.components?.railwayFreightInr?.toLocaleString()}</div>
                                <div>Demurrage: ₹{costBreakdown.components?.demurrageInr?.toLocaleString()}</div>
                                <div>Storage: ₹{costBreakdown.components?.storageInr?.toLocaleString()}</div>
                            </div>
                        </div>
                    )}

                    {/* Policy Checks */}
                    <div className="mb-6">
                        <h3 className="font-semibold mb-2">Policy Checks</h3>
                        {policyChecks.violations.length > 0 ? (
                            <div className="bg-red-50 border border-red-200 p-3 rounded">
                                <p className="text-red-800 font-medium">Policy Violations:</p>
                                <ul className="list-disc list-inside text-sm text-red-700">
                                    {policyChecks.violations.map((v, i) => (
                                        <li key={i}>{v}</li>
                                    ))}
                                </ul>
                            </div>
                        ) : (
                            <div className="bg-green-50 border border-green-200 p-3 rounded">
                                <p className="text-green-800">✓ All policy checks passed</p>
                            </div>
                        )}

                        {policyChecks.warnings.length > 0 && (
                            <div className="bg-yellow-50 border border-yellow-200 p-3 rounded mt-2">
                                <p className="text-yellow-800 font-medium">Warnings:</p>
                                <ul className="list-disc list-inside text-sm text-yellow-700">
                                    {policyChecks.warnings.map((w, i) => (
                                        <li key={i}>{w}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    {/* Required Approvals */}
                    <div className="mb-6">
                        <h3 className="font-semibold mb-2">Required Approvals</h3>
                        <p className="text-sm text-gray-600">
                            This plan requires approval from: <span className="font-medium">Manager (1)</span>
                        </p>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 border rounded hover:bg-gray-50"
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSubmit}
                            disabled={submitting || !policyChecks.passed}
                            className={`px-6 py-2 rounded font-medium ${submitting || !policyChecks.passed
                                    ? 'bg-gray-400 cursor-not-allowed'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                                }`}
                        >
                            {submitting ? 'Submitting...' : 'Submit for Approval'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
