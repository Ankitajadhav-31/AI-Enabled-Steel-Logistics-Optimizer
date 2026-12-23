/**
 * Sequential Discharge Rule Engine
 * 
 * Validates Haldia sequencing and lightering requirements
 * Enforces HARD and SOFT rules with override capabilities
 */

const SequenceRule = require('../models/SequenceRule');
const LighteringRule = require('../models/LighteringRule');
const PortHydrography = require('../models/PortHydrography');
const OverrideRequest = require('../models/OverrideRequest');

// In-memory cache for rules (TTL: 60 seconds)
const cache = new Map();
const CACHE_TTL = 60 * 1000;

/**
 * Validate Haldia sequencing for a plan
 */
async function validateHaldiaSequence(plan) {
    try {
        const {
            vesselCalls = [],
            vesselType,
            laneCode,
            totalCargoTons = 0
        } = plan;

        const violations = [];

        // Extract port sequence from vessel calls
        const portSequence = vesselCalls
            .sort((a, b) => (a.callOrder || 0) - (b.callOrder || 0))
            .map(call => call.portCode?.toUpperCase());

        // 1. Check Haldia sequencing rules
        const sequenceViolations = await checkHaldiaSequencing({
            portSequence,
            vesselCalls,
            vesselType,
            laneCode
        });
        violations.push(...sequenceViolations);

        // 2. Check lightering requirements
        const lighteringViolations = await checkLighteringRequirements({
            vesselCalls,
            vesselType,
            laneCode,
            totalCargoTons
        });
        violations.push(...lighteringViolations);

        // Separate HARD and SOFT violations
        const hardViolations = violations.filter(v => v.severity === 'HARD');
        const softViolations = violations.filter(v => v.severity === 'SOFT');

        return {
            valid: hardViolations.length === 0,
            violations,
            hardViolations,
            softViolations,
            summary: {
                totalViolations: violations.length,
                hardCount: hardViolations.length,
                softCount: softViolations.length,
                canRequestOverride: hardViolations.some(v => v.overridable),
                totalPenaltyInr: softViolations.reduce((sum, v) => sum + (v.penaltyInr || 0), 0)
            }
        };

    } catch (error) {
        console.error('Haldia sequence validation error:', error);
        throw error;
    }
}

/**
 * Check Haldia sequencing rules
 */
async function checkHaldiaSequencing({ portSequence, vesselCalls, vesselType, laneCode }) {
    const violations = [];

    try {
        // Get active sequence rules
        const rules = await SequenceRule.getActiveRules();

        for (const rule of rules) {
            // Check if rule applies to this sequence
            if (!rule.appliesTo(portSequence, vesselType, laneCode)) {
                continue;
            }

            // Find Haldia in sequence
            const haldiaIndex = portSequence.findIndex(port => port === 'HALDIA');

            if (haldiaIndex !== -1) {
                const actualPosition = haldiaIndex + 1; // Convert to 1-based

                if (rule.requiredPosition && actualPosition !== rule.requiredPosition) {
                    violations.push({
                        code: 'HALDIA_SEQUENCING_VIOLATION',
                        ruleId: rule.sequenceId,
                        severity: rule.enforcement,
                        message: `Haldia must be at position ${rule.requiredPosition}, but found at position ${actualPosition}`,
                        details: {
                            portCode: 'HALDIA',
                            requiredPosition: rule.requiredPosition,
                            actualPosition,
                            sequence: portSequence,
                            vesselType,
                            laneCode
                        },
                        overridable: rule.overridable,
                        penaltyInr: rule.penaltyInr || 0,
                        ruleRef: rule._id
                    });
                }
            }
        }

    } catch (error) {
        console.error('Haldia sequencing check error:', error);
    }

    return violations;
}

/**
 * Check lightering requirements
 */
async function checkLighteringRequirements({ vesselCalls, vesselType, laneCode, totalCargoTons }) {
    const violations = [];

    try {
        // Get applicable lightering rules
        const rules = await LighteringRule.getApplicableRules(vesselType, laneCode);

        for (const rule of rules) {
            // Check if shallow port is in the sequence
            const hasShallowPort = vesselCalls.some(
                call => call.portCode?.toUpperCase() === rule.shallowPortCode
            );

            if (!hasShallowPort) {
                continue; // Rule doesn't apply
            }

            // Check lightering compliance
            const compliance = rule.checkLighteringCompliance(vesselCalls, totalCargoTons);

            if (!compliance.compliant) {
                violations.push({
                    code: 'HALDIA_LIGHTERING_REQUIREMENT_FAILED',
                    ruleId: rule.ruleId,
                    severity: rule.enforcement,
                    message: compliance.message,
                    details: {
                        shallowPort: rule.shallowPortCode,
                        requiredPrePorts: rule.requiredPrePorts,
                        minPreDischargeFraction: rule.minPreDischargeFraction,
                        totalCargoTons,
                        vesselType,
                        laneCode,
                        vesselCalls: vesselCalls.map(call => ({
                            portCode: call.portCode,
                            callOrder: call.callOrder,
                            dischargeTons: call.dischargeTons
                        }))
                    },
                    overridable: rule.overridable,
                    penaltyInr: rule.penaltyInr || 0,
                    ruleRef: rule._id
                });
            }
        }

    } catch (error) {
        console.error('Lightering requirements check error:', error);
    }

    return violations;
}

/**
 * Check all sequential rules for a plan
 */
async function checkSequentialRulesForPlan(plan) {
    try {
        // Use cache key based on plan structure
        const cacheKey = JSON.stringify({
            vesselCalls: plan.vesselCalls,
            vesselType: plan.vesselType,
            laneCode: plan.laneCode,
            totalCargoTons: plan.totalCargoTons
        });

        const cached = cache.get(cacheKey);
        if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
            return { ...cached.data, cached: true };
        }

        // Validate Haldia sequence
        const result = await validateHaldiaSequence(plan);

        // Add additional context
        result.planId = plan._id || plan.planId;
        result.vesselId = plan.vesselId;
        result.validatedAt = new Date().toISOString();

        // Cache result
        cache.set(cacheKey, { data: result, timestamp: Date.now() });

        return result;

    } catch (error) {
        console.error('Sequential rules validation error:', error);
        throw error;
    }
}

/**
 * Check if user can request override for violations
 */
async function canRequestOverride(violations, user) {
    try {
        // Check if user has planner role
        const plannerRoles = ['central-planner', 'central-logistics-planner'];
        if (!plannerRoles.includes(user.role)) {
            return false;
        }

        // Check if any violations are overridable
        const overridableViolations = violations.filter(v => v.overridable);
        return overridableViolations.length > 0;

    } catch (error) {
        console.error('Override check error:', error);
        return false;
    }
}

/**
 * Get lightering recommendations for a shallow port
 */
async function getLighteringRecommendations(shallowPortCode, vesselType, totalCargoTons) {
    try {
        // Get lightering rules for the shallow port
        const rules = await LighteringRule.getActiveRulesForPort(shallowPortCode);

        if (rules.length === 0) {
            return {
                required: false,
                message: 'No lightering requirements found'
            };
        }

        const rule = rules[0]; // Use first (highest priority) rule

        // Get port hydrography data
        const shallowPort = await PortHydrography.findOne({
            portCode: shallowPortCode.toUpperCase()
        });

        const deepPorts = await PortHydrography.find({
            portCode: { $in: rule.requiredPrePorts },
            isActive: true
        });

        const minDischargeAmount = totalCargoTons * rule.minPreDischargeFraction;

        return {
            required: true,
            shallowPort: {
                code: shallowPortCode,
                name: shallowPort?.name,
                maxDraught: shallowPort?.maxDraughtM,
                category: shallowPort?.category
            },
            lighteringOptions: deepPorts.map(port => ({
                code: port.portCode,
                name: port.name,
                maxDraught: port.maxDraughtM,
                category: port.category
            })),
            requirements: {
                minPreDischargeFraction: rule.minPreDischargeFraction,
                minDischargeAmount,
                minDischargePercentage: (rule.minPreDischargeFraction * 100).toFixed(1)
            },
            recommendations: {
                suggestedSequence: rule.requiredPrePorts.concat([shallowPortCode]),
                optimalDischarge: Math.ceil(minDischargeAmount * 1.1), // 10% buffer
                notes: `Discharge at least ${(rule.minPreDischargeFraction * 100).toFixed(1)}% (${minDischargeAmount.toFixed(0)} tons) at deep port before ${shallowPortCode}`
            }
        };

    } catch (error) {
        console.error('Lightering recommendations error:', error);
        throw error;
    }
}

/**
 * Validate vessel sequence for optimizer
 * Quick validation for use in optimization loops
 */
async function isSequenceValid(portSequence, vesselType, laneCode) {
    try {
        // Quick check for Haldia position
        const haldiaIndex = portSequence.findIndex(port => port?.toUpperCase() === 'HALDIA');

        if (haldiaIndex === -1) {
            return true; // No Haldia, no constraint
        }

        if (portSequence.length === 1) {
            return true; // Single port, no sequencing constraint
        }

        // Haldia must be at position 2 (index 1)
        if (haldiaIndex !== 1) {
            return false;
        }

        // Quick check for valid pre-port
        const validPrePorts = ['PARADIP', 'GANGAVARAM', 'VIZAG'];
        const prePort = portSequence[0]?.toUpperCase();

        return validPrePorts.includes(prePort);

    } catch (error) {
        console.error('Sequence validation error:', error);
        return false;
    }
}

/**
 * Clear cache
 */
function clearCache() {
    cache.clear();
}

module.exports = {
    validateHaldiaSequence,
    checkSequentialRulesForPlan,
    canRequestOverride,
    getLighteringRecommendations,
    isSequenceValid,
    clearCache
};
