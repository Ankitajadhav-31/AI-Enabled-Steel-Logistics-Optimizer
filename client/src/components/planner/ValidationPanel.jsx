import { useState, useEffect } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { validatePlan, formatViolations, getViolationColor } from '../../services/apiCalls/rulesApi';

/**
 * Validation Panel Component
 * 
 * Real-time validation of plan against business rules
 * Shows violations and allows override requests
 * 
 * Usage in Plan Builder:
 * <ValidationPanel
 *   vesselType="CAPE"
 *   lane="AUS-IND"
 *   portSequence={["PARADIP", "HALDIA"]}
 *   onValidationChange={(isValid) => setIsValid(isValid)}
 *   onRequestOverride={() => openOverrideModal()}
 * />
 */
const ValidationPanel = ({
    vesselType,
    lane,
    portSequence = [],
    vesselId,
    onValidationChange,
    onRequestOverride,
    autoValidate = true
}) => {
    const [loading, setLoading] = useState(false);
    const [validation, setValidation] = useState(null);
    const [formattedViolations, setFormattedViolations] = useState(null);

    useEffect(() => {
        if (autoValidate && portSequence.length > 0) {
            validateCurrentPlan();
        }
    }, [vesselType, lane, portSequence, autoValidate]);

    const validateCurrentPlan = async () => {
        try {
            setLoading(true);

            const result = await validatePlan({
                vesselType,
                lane,
                portSequence,
                vesselId
            });

            setValidation(result);
            const formatted = formatViolations(result.violations || []);
            setFormattedViolations(formatted);

            // Notify parent component
            if (onValidationChange) {
                onValidationChange(result.valid);
            }

        } catch (error) {
            console.error('Validation error:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    <span className="text-sm text-gray-600">Validating plan...</span>
                </div>
            </div>
        );
    }

    if (!validation) {
        return (
            <div className="bg-gray-50 rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-600">
                    Add ports to validate plan
                </p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
            {/* Header */}
            <div className={`px-4 py-3 border-b ${validation.valid
                    ? 'bg-green-50 border-green-200'
                    : 'bg-red-50 border-red-200'
                }`}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {validation.valid ? (
                            <>
                                <CheckCircle className="w-5 h-5 text-green-600" />
                                <span className="font-semibold text-green-900">Plan Valid</span>
                            </>
                        ) : (
                            <>
                                <XCircle className="w-5 h-5 text-red-600" />
                                <span className="font-semibold text-red-900">
                                    {validation.summary.totalViolations} Violation(s)
                                </span>
                            </>
                        )}
                    </div>
                    <button
                        onClick={validateCurrentPlan}
                        className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                        Re-validate
                    </button>
                </div>
            </div>

            {/* Violations */}
            {!validation.valid && formattedViolations && (
                <div className="p-4 space-y-3">
                    {/* Hard Violations */}
                    {formattedViolations.hard.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-red-600" />
                                <span className="text-sm font-semibold text-red-900">
                                    Hard Violations ({formattedViolations.hard.length})
                                </span>
                            </div>
                            {formattedViolations.hard.map((violation, idx) => (
                                <ViolationCard key={idx} violation={violation} />
                            ))}
                        </div>
                    )}

                    {/* Soft Violations */}
                    {formattedViolations.soft.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-yellow-600" />
                                <span className="text-sm font-semibold text-yellow-900">
                                    Soft Violations ({formattedViolations.soft.length})
                                </span>
                            </div>
                            {formattedViolations.soft.map((violation, idx) => (
                                <ViolationCard key={idx} violation={violation} />
                            ))}
                            {formattedViolations.totalPenalty > 0 && (
                                <div className="mt-2 p-2 bg-yellow-50 rounded border border-yellow-200">
                                    <span className="text-sm text-yellow-900">
                                        Total Penalty: ₹{formattedViolations.totalPenalty.toLocaleString()}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Override Button */}
                    {validation.summary.canRequestOverride && onRequestOverride && (
                        <div className="pt-3 border-t border-gray-200">
                            <button
                                onClick={() => onRequestOverride(validation.violations)}
                                className="w-full px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-medium"
                            >
                                Request Override
                            </button>
                            <p className="mt-2 text-xs text-gray-600 text-center">
                                Override requires approval from Logistics Approver
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* Valid State */}
            {validation.valid && (
                <div className="p-4">
                    <p className="text-sm text-green-800">
                        ✓ All business rules satisfied
                    </p>
                    {validation.summary.softViolations > 0 && (
                        <p className="mt-2 text-sm text-yellow-800">
                            Note: {validation.summary.softViolations} soft violation(s) with penalty of ₹
                            {validation.summary.totalPenaltyInr.toLocaleString()}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
};

/**
 * Violation Card Component
 */
const ViolationCard = ({ violation }) => {
    const colorClass = getViolationColor(violation.severity);

    return (
        <div className={`p-3 rounded-lg border ${colorClass}`}>
            <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono font-semibold">
                            {violation.ruleCode}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded ${violation.severity === 'HARD'
                                ? 'bg-red-200 text-red-900'
                                : 'bg-yellow-200 text-yellow-900'
                            }`}>
                            {violation.severity}
                        </span>
                    </div>
                    <p className="text-sm font-medium mb-1">
                        {violation.message}
                    </p>
                    {violation.details && (
                        <div className="text-xs opacity-75 space-y-1">
                            {violation.details.maxAllowed && (
                                <div>Max Allowed: {violation.details.maxAllowed}</div>
                            )}
                            {violation.details.actual && (
                                <div>Actual: {violation.details.actual}</div>
                            )}
                            {violation.details.ports && (
                                <div>Ports: {violation.details.ports.join(' → ')}</div>
                            )}
                            {violation.details.requiredPosition && (
                                <div>
                                    Required Position: {violation.details.requiredPosition} |
                                    Actual: {violation.details.actualPosition}
                                </div>
                            )}
                        </div>
                    )}
                </div>
                {violation.overridable && (
                    <span className="text-xs px-2 py-1 bg-white rounded border border-current">
                        Overridable
                    </span>
                )}
            </div>
        </div>
    );
};

export default ValidationPanel;
