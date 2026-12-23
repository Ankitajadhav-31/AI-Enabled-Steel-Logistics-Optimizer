/**
 * Rule Engine Service
 * 
 * Validates plans against business rules, port call limits, and sequencing constraints.
 * Supports HARD and SOFT rules with override capabilities.
 */

const BusinessRule = require('../models/BusinessRule');
const PortCallRule = require('../models/PortCallRule');
const SequenceRule = require('../models/SequenceRule');
const OverrideRequest = require('../models/OverrideRequest');

// In-memory cache for rules (TTL: 60 seconds)
const cache = new Map();
const CACHE_TTL = 60 * 1000;

/**
 * Validate a plan against all applicable rules
 * @param {Object} plan - Plan object with vessel, route, sequence
 * @returns {Promise<Object>} Validation result with violations
 */
async function validatePlan(plan) {
    try {
        const violations = [];

        // Extract plan details
        const {
            vesselId,
            vesselType,
            lane,
            portSequence = [],
            route = []
        } = plan;

        // Get distinct discharge ports
        const dischargePorts = portSequence.filter(p => p.type === 'DISCHARGE' || !p.type);
        const distinctPorts = [...new Set(dischargePorts.map(p => p.portCode || p))];

        // 1. Validate port call limits
        const portCallViolations = await validatePortCallLimits({
            vesselType,
            lane,
            portCount: distinctPorts.length,
            ports: distinctPorts
        });
        violations.push(...portCallViolations);

        // 2. Validate sequencing rules
        const sequenceViolations = await validateSequencing({
            portSequence: distinctPorts,
            vesselType,
            lane
        });
        violations.push(...sequenceViolations);

        // 3. Check business rules
        const businessViolations = await validateBusinessRules({
            vesselType,
            lane,
            portCount: distinctPorts.length,
            portSequence: distinctPorts
        });
        violations.push(...businessViolations);

        // Determine if plan is valid
        const hardViolations = violations.filter(v => v.severity === 'HARD');
        const softViolations = violations.filter(v => v.severity === 'SOFT');

        return {
            valid: hardViolations.length === 0,
            violations,
            summary: {
                totalViolations: violations.length,
                hardViolations: hardViolations.length,
                softViolations: softViolations.length,
                canRequestOverride: hardViolations.some(v => v.overridable),
                totalPenaltyInr: softViolations.reduce((sum, v) => sum + (v.penaltyInr || 0), 0)
            }
        };

    } catch (error) {
        console.error('Plan validation error:', error);
        throw error;
    }
}

/**
 * Validate port call limits
 */
async function validatePortCallLimits({ vesselType, lane, portCount, ports }) {
    const violations = [];

    try {
        // Get applicable port call rule
        const rule = await PortCallRule.getApplicableRule(vesselType, lane);

        if (!rule) {
            // Check global default
            const globalRule = await BusinessRule.getRuleByCode('GLOBAL_MAX_PORT_CALLS');
            if (globalRule && portCount > globalRule.value) {
                violations.push({
                    ruleCode: 'GLOBAL_MAX_PORT_CALLS',
                    ruleType: 'PORT_CALL',
                    severity: globalRule.enforcement,
                    message: `Vessel exceeds maximum port calls: ${portCount} > ${globalRule.value}`,
                    details: {
                        maxAllowed: globalRule.value,
                        actual: portCount,
                        ports
                    },
                    overridable: globalRule.overridable,
                    penaltyInr: globalRule.penaltyInr
                });
            }
        } else {
            // Check specific rule
            if (portCount > rule.maxPortCalls) {
                violations.push({
                    ruleCode: rule.ruleId,
                    ruleType: 'PORT_CALL',
                    severity: rule.enforcement,
                    message: `Vessel exceeds maximum port calls for ${vesselType}/${lane}: ${portCount} > ${rule.maxPortCalls}`,
                    details: {
                        maxAllowed: rule.maxPortCalls,
                        actual: portCount,
                        ports,
                        vesselType,
                        lane
                    },
                    overridable: rule.overridable,
                    penaltyInr: rule.penaltyInr
                });
            }
        }

    } catch (error) {
        console.error('Port call validation error:', error);
    }

    return violations;
}

/**
 * Validate sequencing rules (e.g., Haldia must be second)
 */
async function validateSequencing({ portSequence, vesselType, lane }) {
    const violations = [];

    try {
        // Get active sequence rules
        const rules = await SequenceRule.getActiveRules();

        for (const rule of rules) {
            // Check if rule applies to this sequence
            if (!rule.appliesTo(portSequence, vesselType, lane)) {
                continue;
            }

            // Check if port is in sequence
            if (rule.portCode) {
                const portIndex = portSequence.findIndex(
                    p => (typeof p === 'string' ? p : p.portCode)?.toUpperCase() === rule.portCode
                );

                if (portIndex !== -1) {
                    // Port is in sequence, check position (convert to 1-based)
                    const actualPosition = portIndex + 1;

                    if (rule.requiredPosition && actualPosition !== rule.requiredPosition) {
                        violations.push({
                            ruleCode: rule.sequenceId,
                            ruleType: 'SEQUENCE',
                            severity: rule.enforcement,
                            message: `${rule.portCode} must be at position ${rule.requiredPosition}, but found at position ${actualPosition}`,
                            details: {
                                portCode: rule.portCode,
                                requiredPosition: rule.requiredPosition,
                                actualPosition,
                                sequence: portSequence
                            },
                            overridable: rule.overridable,
                            penaltyInr: rule.penaltyInr
                        });
                    }
                }
            }
        }

    } catch (error) {
        console.error('Sequence validation error:', error);
    }

    return violations;
}

/**
 * Validate business rules
 */
async function validateBusinessRules({ vesselType, lane, portCount, portSequence }) {
    const violations = [];

    try {
        // Get active business rules
        const rules = await BusinessRule.getActiveRules();

        for (const rule of rules) {
            // Skip rules already checked
            if (rule.code === 'GLOBAL_MAX_PORT_CALLS') continue;
            if (rule.code === 'HALDIA_SEQUENCING') continue;

            // Check vessel-type specific rules
            if (rule.scope.includes('VESSEL_TYPE:')) {
                const ruleVesselType = rule.scope.split(':')[1];
                if (ruleVesselType === vesselType?.toUpperCase()) {
                    if (rule.code.includes('MAX_PORT_CALLS') && portCount > rule.value) {
                        violations.push({
                            ruleCode: rule.code,
                            ruleType: 'BUSINESS',
                            severity: rule.enforcement,
                            message: `${vesselType} vessels exceed maximum port calls: ${portCount} > ${rule.value}`,
                            details: {
                                maxAllowed: rule.value,
                                actual: portCount,
                                vesselType
                            },
                            overridable: rule.overridable,
                            penaltyInr: rule.penaltyInr
                        });
                    }
                }
            }
        }

    } catch (error) {
        console.error('Business rule validation error:', error);
    }

    return violations;
}

/**
 * Check if a port call is allowed (quick check for optimizer)
 * @param {string} vesselId - Vessel ID
 * @param {string} vesselType - Vessel type
 * @param {Array} route - Proposed route
 * @returns {Promise<boolean>} Whether port call is allowed
 */
async function isPortCallAllowed(vesselId, vesselType, route) {
    try {
        const distinctPorts = [...new Set(route.map(p => p.portCode || p))];
        const portCount = distinctPorts.length;

        // Quick check against global max
        const globalRule = await BusinessRule.getRuleByCode('GLOBAL_MAX_PORT_CALLS');
        if (globalRule && portCount > globalRule.value) {
            return globalRule.enforcement === 'SOFT'; // Allow if soft rule
        }

        return true;

    } catch (error) {
        console.error('Port call check error:', error);
        return false;
    }
}

/**
 * Enforce Haldia-second rule
 * @param {Array} sequence - Port sequence
 * @returns {boolean} Whether sequence is valid
 */
function enforceHaldiaSecond(sequence) {
    const haldiaIndex = sequence.findIndex(
        p => (typeof p === 'string' ? p : p.portCode)?.toUpperCase() === 'HALDIA'
    );

    // If Haldia not in sequence, rule doesn't apply
    if (haldiaIndex === -1) return true;

    // If only one port, rule doesn't apply
    if (sequence.length === 1) return true;

    // Haldia must be at index 1 (position 2 in 1-based)
    return haldiaIndex === 1;
}

/**
 * Apply overrides to a plan
 * @param {Object} plan - Plan object
 * @param {Object} overrideRequest - Override request details
 * @returns {Promise<Object>} Override request record
 */
async function applyOverrides(plan, overrideRequest) {
    try {
        const {
            planId,
            requestedBy,
            violations,
            reason,
            expectedCostImpactInr,
            operationalJustification,
            supportingDocuments
        } = overrideRequest;

        // Calculate expiration (4 hours default)
        const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);

        // Create override request
        const override = new OverrideRequest({
            planId,
            requestedBy,
            violations,
            reason,
            expectedCostImpactInr,
            operationalJustification,
            supportingDocuments,
            planSnapshot: plan,
            expiresAt,
            auditTrail: [{
                action: 'CREATED',
                userId: requestedBy,
                timestamp: new Date(),
                details: { reason }
            }]
        });

        await override.save();

        return {
            success: true,
            overrideRequestId: override._id,
            status: 'PENDING',
            expiresAt,
            message: 'Override request created successfully'
        };

    } catch (error) {
        console.error('Apply overrides error:', error);
        throw error;
    }
}

/**
 * Calculate total penalty for soft violations
 * @param {Array} violations - Array of violations
 * @returns {number} Total penalty in INR
 */
function calculateTotalPenalty(violations) {
    return violations
        .filter(v => v.severity === 'SOFT')
        .reduce((sum, v) => sum + (v.penaltyInr || 0), 0);
}

/**
 * Clear cache
 */
function clearCache() {
    cache.clear();
}

module.exports = {
    validatePlan,
    validatePortCallLimits,
    validateSequencing,
    validateBusinessRules,
    isPortCallAllowed,
    enforceHaldiaSecond,
    applyOverrides,
    calculateTotalPenalty,
    clearCache
};
