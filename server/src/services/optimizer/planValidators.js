/**
 * Plan Validators
 * Server-side validation of plan constraints
 */

const logger = require('../../utils/logger');

/**
 * Validate sequential discharge constraint (Haldia must be second)
 */
function validateSequentialDischarge(planSnapshot) {
    const violations = [];

    const vesselCalls = planSnapshot.vesselCalls || [];

    for (const vesselCall of vesselCalls) {
        const calls = vesselCall.calls || [];

        for (const call of calls) {
            if (call.portCode === 'HALDIA') {
                if (call.callOrder !== 2) {
                    violations.push({
                        type: 'SEQUENCE_VIOLATION',
                        severity: 'ERROR',
                        vesselId: vesselCall.vesselId,
                        portCode: 'HALDIA',
                        currentOrder: call.callOrder,
                        requiredOrder: 2,
                        message: `Haldia must be visited second. Currently at position ${call.callOrder}`,
                        remediation: 'Reorder vessel calls to place Haldia as the second port call'
                    });
                }
            }
        }
    }

    return {
        valid: violations.length === 0,
        violations,
        constraint: 'SEQUENTIAL_DISCHARGE'
    };
}

/**
 * Validate max port calls per vessel
 */
function validateMaxPortCalls(planSnapshot, maxCalls = 5) {
    const violations = [];

    const vesselCalls = planSnapshot.vesselCalls || [];

    for (const vesselCall of vesselCalls) {
        const calls = vesselCall.calls || [];

        if (calls.length > maxCalls) {
            violations.push({
                type: 'MAX_CALLS_EXCEEDED',
                severity: 'ERROR',
                vesselId: vesselCall.vesselId,
                currentCalls: calls.length,
                maxAllowed: maxCalls,
                message: `Vessel ${vesselCall.vesselId} has ${calls.length} port calls, maximum allowed is ${maxCalls}`,
                remediation: `Reduce port calls to ${maxCalls} or less, or split cargo across multiple vessels`
            });
        }
    }

    return {
        valid: violations.length === 0,
        violations,
        constraint: 'MAX_PORT_CALLS'
    };
}

/**
 * Validate plant quality constraints
 */
function validatePlantQuality(planSnapshot, stockSnapshot = {}) {
    const violations = [];
    const warnings = [];

    // Get plant requirements from plan
    const plantRequirements = planSnapshot.plantQualityRequirements || {};

    for (const [plantId, requirements] of Object.entries(plantRequirements)) {
        for (const [qualityKey, minValue] of Object.entries(requirements)) {
            // Check if any port can supply this quality
            const availablePorts = findPortsWithQuality(stockSnapshot, qualityKey, minValue);

            if (availablePorts.length === 0) {
                violations.push({
                    type: 'QUALITY_CONSTRAINT_VIOLATION',
                    severity: 'ERROR',
                    plantId,
                    qualityKey,
                    requiredValue: minValue,
                    message: `No port can supply ${qualityKey} >= ${minValue} for plant ${plantId}`,
                    remediation: 'Consider blending from multiple ports or sourcing from alternate suppliers'
                });
            } else if (availablePorts.length === 1) {
                warnings.push({
                    type: 'QUALITY_CONSTRAINT_WARNING',
                    severity: 'WARNING',
                    plantId,
                    qualityKey,
                    requiredValue: minValue,
                    availablePorts,
                    message: `Only one port (${availablePorts[0]}) can supply required quality`,
                    remediation: 'Consider backup options in case of port unavailability'
                });
            }
        }
    }

    return {
        valid: violations.length === 0,
        violations,
        warnings,
        constraint: 'PLANT_QUALITY'
    };
}

/**
 * Validate rake availability
 */
function validateRakeAvailability(planSnapshot, rakeSnapshot = {}) {
    const violations = [];
    const warnings = [];

    const rakeRequirements = planSnapshot.rakeRequirements || [];

    for (const requirement of rakeRequirements) {
        const portCode = requirement.portCode;
        const required = requirement.requiredRakes;

        const availability = rakeSnapshot[portCode] || { availableRakes: 0 };
        const available = availability.availableRakes || 0;

        if (required > available) {
            const shortage = required - available;

            violations.push({
                type: 'RAKE_SHORTAGE',
                severity: 'ERROR',
                portCode,
                requiredRakes: required,
                availableRakes: available,
                shortage,
                message: `Port ${portCode} requires ${required} rakes but only ${available} available (shortage: ${shortage})`,
                remediation: `Arrange ${shortage} additional rakes or reduce discharge tonnage at ${portCode}`
            });
        } else if (required > available * 0.8) {
            warnings.push({
                type: 'RAKE_CAPACITY_WARNING',
                severity: 'WARNING',
                portCode,
                requiredRakes: required,
                availableRakes: available,
                utilizationPercent: (required / available * 100).toFixed(1),
                message: `Port ${portCode} rake utilization is high (${(required / available * 100).toFixed(1)}%)`,
                remediation: 'Consider backup rake arrangements or stagger vessel arrivals'
            });
        }
    }

    return {
        valid: violations.length === 0,
        violations,
        warnings,
        constraint: 'RAKE_AVAILABILITY'
    };
}

/**
 * Validate vessel draft constraints
 */
function validateVesselDraft(planSnapshot, portMasterData = {}) {
    const violations = [];
    const warnings = [];

    const vesselCalls = planSnapshot.vesselCalls || [];

    for (const vesselCall of vesselCalls) {
        const vesselDraft = vesselCall.draftM || 0;
        const calls = vesselCall.calls || [];

        for (const call of calls) {
            const portCode = call.portCode;
            const portData = portMasterData[portCode] || {};
            const maxDraft = portData.maxDraftM || 20;

            if (vesselDraft > maxDraft) {
                violations.push({
                    type: 'DRAFT_EXCEEDED',
                    severity: 'ERROR',
                    vesselId: vesselCall.vesselId,
                    portCode,
                    vesselDraft,
                    maxDraft,
                    message: `Vessel ${vesselCall.vesselId} draft (${vesselDraft}m) exceeds port ${portCode} max draft (${maxDraft}m)`,
                    remediation: 'Consider lightering, alternate port, or different vessel'
                });
            } else if (vesselDraft > maxDraft * 0.95) {
                warnings.push({
                    type: 'DRAFT_WARNING',
                    severity: 'WARNING',
                    vesselId: vesselCall.vesselId,
                    portCode,
                    vesselDraft,
                    maxDraft,
                    clearance: maxDraft - vesselDraft,
                    message: `Vessel ${vesselCall.vesselId} draft (${vesselDraft}m) is close to port ${portCode} limit (${maxDraft}m)`,
                    remediation: 'Monitor tidal conditions and consider safety margins'
                });
            }
        }
    }

    return {
        valid: violations.length === 0,
        violations,
        warnings,
        constraint: 'VESSEL_DRAFT'
    };
}

/**
 * Validate all constraints
 */
function validateAll(planSnapshot, context = {}) {
    const results = {
        valid: true,
        violations: [],
        warnings: [],
        constraints: {}
    };

    // Run all validators
    const validators = [
        { name: 'SEQUENTIAL_DISCHARGE', fn: () => validateSequentialDischarge(planSnapshot) },
        { name: 'MAX_PORT_CALLS', fn: () => validateMaxPortCalls(planSnapshot, context.maxPortCallsPerVessel) },
        { name: 'PLANT_QUALITY', fn: () => validatePlantQuality(planSnapshot, context.stockSnapshot) },
        { name: 'RAKE_AVAILABILITY', fn: () => validateRakeAvailability(planSnapshot, context.rakeSnapshot) },
        { name: 'VESSEL_DRAFT', fn: () => validateVesselDraft(planSnapshot, context.portMasterData) }
    ];

    for (const validator of validators) {
        try {
            const result = validator.fn();
            results.constraints[validator.name] = result;

            if (!result.valid) {
                results.valid = false;
                results.violations.push(...result.violations);
            }

            if (result.warnings) {
                results.warnings.push(...result.warnings);
            }
        } catch (error) {
            logger.error(`Validator ${validator.name} failed`, { error: error.message });
        }
    }

    return results;
}

/**
 * Helper: Find ports with required quality
 */
function findPortsWithQuality(stockSnapshot, qualityKey, minValue) {
    const ports = [];

    for (const [portCode, stock] of Object.entries(stockSnapshot)) {
        const qualities = stock.qualities || {};
        if (qualities[qualityKey] >= minValue) {
            ports.push(portCode);
        }
    }

    return ports;
}

/**
 * Explain plan changes in domain terms
 */
function explainPlanChanges(originalPlan, optimizedPlan) {
    const explanations = [];

    // Compare vessel calls
    const origVessels = originalPlan.vesselCalls || [];
    const optVessels = optimizedPlan.vesselCalls || [];

    // Detect ETA changes
    for (let i = 0; i < Math.min(origVessels.length, optVessels.length); i++) {
        const orig = origVessels[i];
        const opt = optVessels[i];

        if (orig.eta !== opt.eta) {
            const origDate = new Date(orig.eta);
            const optDate = new Date(opt.eta);
            const diffHours = (optDate - origDate) / (1000 * 60 * 60);

            explanations.push({
                type: 'ETA_CHANGE',
                vesselId: orig.vesselId,
                change: `ETA shifted by ${diffHours > 0 ? '+' : ''}${diffHours.toFixed(1)} hours`,
                reason: diffHours > 0 ? 'Waiting to avoid congestion' : 'Expedited arrival'
            });
        }

        // Detect port changes
        const origPorts = (orig.calls || []).map(c => c.portCode);
        const optPorts = (opt.calls || []).map(c => c.portCode);

        if (JSON.stringify(origPorts) !== JSON.stringify(optPorts)) {
            explanations.push({
                type: 'PORT_CHANGE',
                vesselId: orig.vesselId,
                original: origPorts.join(' → '),
                optimized: optPorts.join(' → '),
                reason: 'Route optimization'
            });
        }
    }

    return explanations;
}

module.exports = {
    validateSequentialDischarge,
    validateMaxPortCalls,
    validatePlantQuality,
    validateRakeAvailability,
    validateVesselDraft,
    validateAll,
    explainPlanChanges
};
