import { useState } from 'react';
import { X, AlertCircle, Upload, DollarSign } from 'lucide-react';
import { requestOverride } from '../../services/apiCalls/rulesApi';
import toast from 'react-hot-toast';

/**
 * Override Modal Component
 * 
 * Modal for requesting override approval for rule violations
 * 
 * Usage:
 * <OverrideModal
 *   isOpen={showModal}
 *   onClose={() => setShowModal(false)}
 *   planId={plan._id}
 *   violations={violations}
 *   onSuccess={(override) => handleOverrideCreated(override)}
 * />
 */
const OverrideModal = ({
    isOpen,
    onClose,
    planId,
    violations = [],
    onSuccess
}) => {
    const [formData, setFormData] = useState({
        reason: '',
        expectedCostImpactInr: '',
        operationalJustification: ''
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validate
        const newErrors = {};
        if (!formData.reason.trim()) {
            newErrors.reason = 'Reason is required';
        }
        if (formData.reason.trim().length < 20) {
            newErrors.reason = 'Reason must be at least 20 characters';
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        try {
            setLoading(true);

            const result = await requestOverride({
                planId,
                violations,
                reason: formData.reason,
                expectedCostImpactInr: formData.expectedCostImpactInr
                    ? parseFloat(formData.expectedCostImpactInr)
                    : null,
                operationalJustification: formData.operationalJustification
            });

            toast.success('Override request submitted successfully');

            if (onSuccess) {
                onSuccess(result);
            }

            handleClose();

        } catch (error) {
            console.error('Override request error:', error);
            toast.error(error.message || 'Failed to submit override request');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setFormData({
            reason: '',
            expectedCostImpactInr: '',
            operationalJustification: ''
        });
        setErrors({});
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
                onClick={handleClose}
            />

            {/* Modal */}
            <div className="flex min-h-full items-center justify-center p-4">
                <div className="relative bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                    {/* Header */}
                    <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">
                                Request Override Approval
                            </h2>
                            <p className="text-sm text-gray-600 mt-1">
                                Submit justification for rule violations
                            </p>
                        </div>
                        <button
                            onClick={handleClose}
                            className="text-gray-400 hover:text-gray-600"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    {/* Content */}
                    <form onSubmit={handleSubmit} className="p-6 space-y-6">
                        {/* Violations Summary */}
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                            <div className="flex items-start gap-3">
                                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
                                <div className="flex-1">
                                    <h3 className="font-semibold text-red-900 mb-2">
                                        {violations.length} Violation(s) Detected
                                    </h3>
                                    <div className="space-y-2">
                                        {violations.map((violation, idx) => (
                                            <div key={idx} className="text-sm text-red-800">
                                                <span className="font-medium">{violation.ruleCode}:</span>{' '}
                                                {violation.message}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Reason */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Reason for Override <span className="text-red-600">*</span>
                            </label>
                            <textarea
                                value={formData.reason}
                                onChange={(e) => {
                                    setFormData({ ...formData, reason: e.target.value });
                                    setErrors({ ...errors, reason: null });
                                }}
                                rows={4}
                                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${errors.reason ? 'border-red-300' : 'border-gray-300'
                                    }`}
                                placeholder="Explain why this override is necessary (minimum 20 characters)..."
                            />
                            {errors.reason && (
                                <p className="mt-1 text-sm text-red-600">{errors.reason}</p>
                            )}
                            <p className="mt-1 text-xs text-gray-500">
                                {formData.reason.length} / 20 characters minimum
                            </p>
                        </div>

                        {/* Expected Cost Impact */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Expected Cost Impact (INR)
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <DollarSign className="w-5 h-5 text-gray-400" />
                                </div>
                                <input
                                    type="number"
                                    value={formData.expectedCostImpactInr}
                                    onChange={(e) => setFormData({
                                        ...formData,
                                        expectedCostImpactInr: e.target.value
                                    })}
                                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    placeholder="75000"
                                />
                            </div>
                            <p className="mt-1 text-xs text-gray-500">
                                Estimated additional cost due to override (optional)
                            </p>
                        </div>

                        {/* Operational Justification */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Operational Justification
                            </label>
                            <textarea
                                value={formData.operationalJustification}
                                onChange={(e) => setFormData({
                                    ...formData,
                                    operationalJustification: e.target.value
                                })}
                                rows={3}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Additional operational context (optional)..."
                            />
                        </div>

                        {/* Supporting Documents */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Supporting Documents
                            </label>
                            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                                <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                                <p className="text-sm text-gray-600">
                                    Drag and drop files here, or click to browse
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    PDF, Excel, or Word documents (optional)
                                </p>
                            </div>
                        </div>

                        {/* Info Box */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <div className="flex gap-3">
                                <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                                <div className="text-sm text-blue-900">
                                    <p className="font-medium mb-1">Override Approval Process</p>
                                    <ul className="list-disc list-inside space-y-1 text-blue-800">
                                        <li>Request will be sent to Logistics Approver</li>
                                        <li>Approval required before plan execution</li>
                                        <li>Request expires in 4 hours if not reviewed</li>
                                        <li>You will be notified of approval/denial</li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 pt-4 border-t border-gray-200">
                            <button
                                type="button"
                                onClick={handleClose}
                                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
                                disabled={loading}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={loading}
                            >
                                {loading ? 'Submitting...' : 'Submit Override Request'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default OverrideModal;
