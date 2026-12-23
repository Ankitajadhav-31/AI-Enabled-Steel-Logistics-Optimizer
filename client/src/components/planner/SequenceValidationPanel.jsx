/**
 * Sequence Validation Panel
 * 
 * Real-time validation of Haldia sequencing and lightering requirements
 * Shows violations and allows override requests
 */

import React, { useState, useEffect } from 'react';
import {
    validatePlanSequence,
    getLighteringRecommendations
} from '../../services/apiCalls/sequenceRulesApi';
import { requestOverride } from '../../services/apiCalls/rulesApi';

const SequenceValidationPanel = ({
    vesselCalls = [],
    vesselType,
    laneCode,
    totalCargoTons,
    vesselId,
    onOverrideRequested
}) => {
    const [validation, setValidation] = useState(null);
    const [loading, setLoading] = useState(false);
    const [showOverrideModal, setShowOverrideModal] = useState(false);
    const [lighteringRecs, setLighteringRecs] = useState(null);

    // Validate sequence whenever inputs change
    useEffect(() => {
        if (vesselCalls.length > 0) {
            validateSequence();
        }
    }, [vesselCalls, vesselType, laneCode, totalCargoTons]);

    const validateSequence = async () => {
        setLoading(true);
        try {
            const result = await validatePlanSequence({
                vesselCalls,
                vesselType,
                laneCode,
                totalCargoTons,
                vesselId
            });
            setValidation(result);

            // If Haldia is in sequence, get lightering recommendations
            const hasHaldia = vesselCalls.some(
                call => call.portCode?.toUpperCase() === 'HALDIA'
            );
            if (hasHaldia) {
                const recs = await getLighteringRecommendations('HALDIA', vesselType, totalCargoTons);
                setLighteringRecs(recs);
            }
        } catch (error) {
            console.error('Validation error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleRequestOverride = () => {
        setShowOverrideModal(true);
    };

    if (loading) {
        return (
            <div className="bg-white rounded-lg shadow p-4">
                <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    <span className="ml-3 text-gray-600">Validating sequence...</span>
                </div>
            </div>
        );
    }

    if (!validation) {
        return null;
    }

    const { valid, hardViolations = [], softViolations = [], summary } = validation;

    return (
        <div className="bg-white rounded-lg shadow">
            {/* Header */}
            <div className={`px-4 py-3 border-b ${valid ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                }`}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center">
                        {valid ? (
                            <>
                                <svg className="w-5 h-5 text-green-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                                <span className="font-medium text-green-800">Sequence Valid</span>
                            </>
                        ) : (
                            <>
                                <svg className="w-5 h-5 text-red-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                </svg>
                                <span className="font-medium text-red-800">Sequence Violations Detected</span>
                            </>
                        )}
                    </div>
                    {summary && (
                        <div className="text-sm text-gray-600">
                            {summary.hardCount > 0 && (
                                <span className="text-red-600 font-medium mr-3">
                                    {summary.hardCount} HARD
                                </span>
                            )}
                            {summary.softCount > 0 && (
                                <span className="text-yellow-600 font-medium">
                                    {summary.softCount} SOFT
                                </span>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Violations List */}
            <div className="p-4">
                {/* HARD Violations */}
                {hardViolations.length > 0 && (
                    <div className="mb-4">
                        <h4 className="text-sm font-semibold text-red-800 mb-2">
                            HARD Violations (Must be resolved or overridden)
                        </h4>
                        <div className="space-y-2">
                            {hardViolations.map((violation, idx) => (
                                <ViolationCard key={idx} violation={violation} severity="HARD" />
                            ))}
                        </div>
                    </div>
                )}

                {/* SOFT Violations */}
                {softViolations.length > 0 && (
                    <div className="mb-4">
                        <h4 className="text-sm font-semibold text-yellow-800 mb-2">
                            SOFT Violations (Warnings with penalties)
                        </h4>
                        <div className="space-y-2">
                            {softViolations.map((violation, idx) => (
                                <ViolationCard key={idx} violation={violation} severity="SOFT" />
                            ))}
                        </div>
                        {summary?.totalPenaltyInr > 0 && (
                            <div className="mt-2 text-sm text-yellow-700">
                                Total Penalty: ₹{summary.totalPenaltyInr.toLocaleString()}
                            </div>
                        )}
                    </div>
                )}

                {/* Lightering Recommendations */}
                {lighteringRecs?.required && (
                    <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <h4 className="text-sm font-semibold text-blue-800 mb-2">
                            Lightering Requirements
                        </h4>
                        <div className="text-sm text-blue-700 space-y-1">
                            <p>
                                <strong>Shallow Port:</strong> {lighteringRecs.shallowPort?.name}
                                (Max Draught: {lighteringRecs.shallowPort?.maxDraught}m)
                            </p>
                            <p>
                                <strong>Required Pre-Discharge:</strong> {lighteringRecs.requirements?.minDischargePercentage}%
                                ({lighteringRecs.requirements?.minDischargeAmount?.toLocaleString()} tons)
                            </p>
                            <p>
                                <strong>Approved Deep Ports:</strong>{' '}
                                {lighteringRecs.lighteringOptions?.map(p => p.name).join(', ')}
                            </p>
                            {lighteringRecs.recommendations?.notes && (
                                <p className="mt-2 text-xs italic">
                                    {lighteringRecs.recommendations.notes}
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Override Request Button */}
                {!valid && summary?.canRequestOverride && (
                    <div className="mt-4">
                        <button
                            onClick={handleRequestOverride}
                            className="w-full bg-orange-600 hover:bg-orange-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                        >
                            Request Override Approval
                        </button>
                    </div>
                )}
            </div>

            {/* Override Modal */}
            {showOverrideModal && (
                <OverrideRequestModal
                    violations={hardViolations}
                    vesselId={vesselId}
                    onClose={() => setShowOverrideModal(false)}
                    onSuccess={(override) => {
                        setShowOverrideModal(false);
                        if (onOverrideRequested) {
                            onOverrideRequested(override);
                        }
                    }}
                />
            )}
        </div>
    );
};

// Violation Card Component
const ViolationCard = ({ violation, severity }) => {
    const bgColor = severity === 'HARD' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200';
    const textColor = severity === 'HARD' ? 'text-red-800' : 'text-yellow-800';

    return (
        <div className={`border rounded-lg p-3 ${bgColor}`}>
            <div className="flex items-start">
                <div className="flex-shrink-0">
                    {severity === 'HARD' ? (
                        <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                    ) : (
                        <svg className="w-5 h-5 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                    )}
                </div>
                <div className="ml-3 flex-1">
                    <p className={`text-sm font-medium ${textColor}`}>
                        {violation.code}
                    </p>
                    <p className={`text-sm mt-1 ${textColor}`}>
                        {violation.message}
                    </p>
                    {violation.details && (
                        <div className="mt-2 text-xs text-gray-600">
                            {violation.details.sequence && (
                                <p>Sequence: {violation.details.sequence.join(' → ')}</p>
                            )}
                            {violation.details.actualPosition && (
                                <p>
                                    Position: {violation.details.actualPosition}
                                    (Required: {violation.details.requiredPosition})
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// Override Request Modal Component
const OverrideRequestModal = ({ violations, vesselId, onClose, onSuccess }) => {
    const [reason, setReason] = useState('');
    const [estimatedCost, setEstimatedCost] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);

        try {
            const override = await requestOverride({
                vesselId,
                type: 'SEQUENCE_RULE',
                triggeredRuleCodes: violations.map(v => v.code),
                reason,
                estimatedCostImpactInr: parseFloat(estimatedCost) || 0,
                violations
            });

            onSuccess(override);
        } catch (error) {
            console.error('Override request error:', error);
            alert('Failed to submit override request: ' + (error.message || 'Unknown error'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                <div className="px-6 py-4 border-b">
                    <h3 className="text-lg font-semibold text-gray-900">
                        Request Override Approval
                    </h3>
                </div>

                <form onSubmit={handleSubmit} className="p-6">
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Violations to Override
                        </label>
                        <div className="space-y-2">
                            {violations.map((v, idx) => (
                                <div key={idx} className="text-sm bg-gray-50 p-2 rounded">
                                    <span className="font-medium">{v.code}:</span> {v.message}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Reason for Override *
                        </label>
                        <textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            required
                            rows={4}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Explain why this override is necessary..."
                        />
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Estimated Cost Impact (₹)
                        </label>
                        <input
                            type="number"
                            value={estimatedCost}
                            onChange={(e) => setEstimatedCost(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="0"
                        />
                    </div>

                    <div className="flex justify-end space-x-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={submitting}
                            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50"
                        >
                            {submitting ? 'Submitting...' : 'Submit Request'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SequenceValidationPanel;
