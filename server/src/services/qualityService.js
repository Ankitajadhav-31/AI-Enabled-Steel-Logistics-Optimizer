/**
 * Quality Service
 * 
 * Handles quality validation, blend calculation, and quality constraint enforcement
 */

const QualitySpec = require('../models/QualitySpec');
const BlendRecipe = require('../models/BlendRecipe');
const QualityToleranceRule = require('../models/QualityToleranceRule');
const StockLot = require('../models/StockLot');
const mongoose = require('mongoose');

/**
 * Validate a lot against plant quality specifications
 */
async function validateLotAgainstSpec(lot, qualitySpec) {
    try {
        const violations = [];

        // Check each property constraint
        for (const [property, constraint] of qualitySpec.propertyConstraints.entries()) {
            const actualValue = lot[property];

            if (actualValue === undefined || actualValue === null) {
                violations.push({
                    property,
                    message: `Property ${property} is missing from lot`,
                    required: constraint,
                    actual: null
                });
                continue;
            }

            // Check min constraint
            if (constraint.min !== undefined && actualValue < constraint.min) {
                // Check if tolerance allows it
                const tolerance = await QualityToleranceRule.getToleranceForProperty(
                    qualitySpec.productType,
                    property
                );

                const deviation = constraint.min - actualValue;

                if (tolerance && tolerance.isWithinTolerance(actualValue, constraint.min, 'min')) {
                    violations.push({
                        property,
                        message: `${property} ${actualValue} is below minimum ${constraint.min} but within tolerance`,
                        required: constraint.min,
                        actual: actualValue,
                        type: 'min',
                        severity: tolerance.enforcement,
                        penalty: tolerance.calculatePenalty(lot.tons || 0, deviation)
                    });
                } else {
                    violations.push({
                        property,
                        message: `${property} ${actualValue} is below minimum ${constraint.min}`,
                        required: constraint.min,
                        actual: actualValue,
                        type: 'min',
                        severity: 'HARD'
                    });
                }
            }

            // Check max constraint
            if (constraint.max !== undefined && actualValue > constraint.max) {
                const tolerance = await QualityToleranceRule.getToleranceForProperty(
                    qualitySpec.productType,
                    property
                );

                const deviation = actualValue - constraint.max;

                if (tolerance && tolerance.isWithinTolerance(actualValue, constraint.max, 'max')) {
                    violations.push({
                        property,
                        message: `${property} ${actualValue} exceeds maximum ${constraint.max} but within tolerance`,
                        required: constraint.max,
                        actual: actualValue,
                        type: 'max',
                        severity: tolerance.enforcement,
                        penalty: tolerance.calculatePenalty(lot.tons || 0, deviation)
                    });
                } else {
                    violations.push({
                        property,
                        message: `${property} ${actualValue} exceeds maximum ${constraint.max}`,
                        required: constraint.max,
                        actual: actualValue,
                        type: 'max',
                        severity: 'HARD'
                    });
                }
            }
        }

        const hardViolations = violations.filter(v => v.severity === 'HARD');
        const softViolations = violations.filter(v => v.severity === 'SOFT');

        return {
            valid: hardViolations.length === 0,
            violations,
            hardViolations,
            softViolations,
            totalPenalty: softViolations.reduce((sum, v) => sum + (v.penalty || 0), 0)
        };

    } catch (error) {
        console.error('Validate lot error:', error);
        throw error;
    }
}

/**
 * Compute blend quality using weighted averages
 */
function computeBlendQuality(components) {
    try {
        const totalTons = components.reduce((sum, c) => sum + c.takeTons, 0);

        if (totalTons === 0) {
            throw new Error('Total tons cannot be zero');
        }

        const blendedQuality = {};

        // Properties to blend (weighted average)
        const properties = [
            'ash_pct', 'cv_kcal_kg', 'sulfur_pct', 'moisture_pct',
            'caO_pct', 'purity_pct', 'siO2_pct'
        ];

        for (const prop of properties) {
            let weightedSum = 0;
            let hasProperty = false;

            for (const component of components) {
                if (component.lot && component.lot[prop] !== undefined && component.lot[prop] !== null) {
                    weightedSum += component.lot[prop] * component.takeTons;
                    hasProperty = true;
                }
            }

            if (hasProperty) {
                blendedQuality[prop] = parseFloat((weightedSum / totalTons).toFixed(2));
            }
        }

        // Moisture-adjusted CV (optional)
        if (blendedQuality.cv_kcal_kg && blendedQuality.moisture_pct) {
            const moistureFraction = blendedQuality.moisture_pct / 100;
            blendedQuality.cv_kcal_kg_adjusted = parseFloat(
                (blendedQuality.cv_kcal_kg * (1 - moistureFraction)).toFixed(0)
            );
        }

        return blendedQuality;

    } catch (error) {
        console.error('Compute blend quality error:', error);
        throw error;
    }
}

/**
 * Suggest blend combinations to meet plant specifications
 */
async function suggestBlend(pendingLots, plantSpec, requiredTons, options = {}) {
    try {
        const { maxComponents = 4, preferredGrades = [] } = options;

        const candidates = [];

        // Filter lots by product type
        const relevantLots = pendingLots.filter(lot => {
            if (plantSpec.productType === 'COAL') {
                return lot.gradeCode && lot.gradeCode.includes('PCI') || lot.gradeCode.includes('COKING');
            } else if (plantSpec.productType === 'LIMESTONE') {
                return lot.gradeCode && lot.gradeCode.includes('LIM');
            }
            return false;
        });

        if (relevantLots.length === 0) {
            return {
                success: false,
                message: 'No relevant lots available',
                candidates: []
            };
        }

        // Try single lot first
        for (const lot of relevantLots) {
            if (lot.tons >= requiredTons) {
                const validation = await validateLotAgainstSpec(lot, plantSpec);

                if (validation.valid || validation.softViolations.length > 0) {
                    candidates.push({
                        components: [{
                            lotId: lot.lotId,
                            gradeCode: lot.gradeCode,
                            takeTons: requiredTons,
                            pct: 1.0,
                            lot
                        }],
                        projectedQuality: {
                            ash_pct: lot.ash_pct,
                            cv_kcal_kg: lot.cv_kcal_kg,
                            sulfur_pct: lot.sulfur_pct,
                            moisture_pct: lot.moisture_pct,
                            caO_pct: lot.caO_pct,
                            purity_pct: lot.purity_pct
                        },
                        meetsSpec: validation.valid,
                        violations: validation.violations,
                        totalPenalty: validation.totalPenalty,
                        notes: 'Single lot allocation',
                        costImpactInr: 0
                    });
                }
            }
        }

        // Try two-component blends
        if (plantSpec.blendAllowed && relevantLots.length >= 2) {
            for (let i = 0; i < relevantLots.length && i < 10; i++) {
                for (let j = i + 1; j < relevantLots.length && j < 10; j++) {
                    const lot1 = relevantLots[i];
                    const lot2 = relevantLots[j];

                    // Try different ratios
                    const ratios = [
                        [0.7, 0.3],
                        [0.6, 0.4],
                        [0.5, 0.5],
                        [0.4, 0.6],
                        [0.3, 0.7]
                    ];

                    for (const [ratio1, ratio2] of ratios) {
                        const tons1 = requiredTons * ratio1;
                        const tons2 = requiredTons * ratio2;

                        // Check if lots have enough tons
                        if (lot1.tons < tons1 || lot2.tons < tons2) {
                            continue;
                        }

                        const components = [
                            { lotId: lot1.lotId, gradeCode: lot1.gradeCode, takeTons: tons1, pct: ratio1, lot: lot1 },
                            { lotId: lot2.lotId, gradeCode: lot2.gradeCode, takeTons: tons2, pct: ratio2, lot: lot2 }
                        ];

                        const blendedQuality = computeBlendQuality(components);
                        const validation = await validateLotAgainstSpec(
                            { ...blendedQuality, tons: requiredTons },
                            plantSpec
                        );

                        if (validation.valid || validation.softViolations.length > 0) {
                            candidates.push({
                                components,
                                projectedQuality: blendedQuality,
                                meetsSpec: validation.valid,
                                violations: validation.violations,
                                totalPenalty: validation.totalPenalty,
                                notes: `Blend: ${(ratio1 * 100).toFixed(0)}% ${lot1.gradeCode} + ${(ratio2 * 100).toFixed(0)}% ${lot2.gradeCode}`,
                                costImpactInr: validation.totalPenalty
                            });
                        }
                    }
                }
            }
        }

        // Sort candidates by feasibility and cost
        candidates.sort((a, b) => {
            // Prioritize valid blends
            if (a.meetsSpec && !b.meetsSpec) return -1;
            if (!a.meetsSpec && b.meetsSpec) return 1;

            // Then by penalty
            return a.totalPenalty - b.totalPenalty;
        });

        return {
            success: candidates.length > 0,
            message: candidates.length > 0 ? `Found ${candidates.length} blend options` : 'No feasible blends found',
            candidates: candidates.slice(0, 10) // Return top 10
        };

    } catch (error) {
        console.error('Suggest blend error:', error);
        throw error;
    }
}

/**
 * Check if blend is feasible
 */
async function isBlendFeasible(lots, spec, requiredTons) {
    try {
        // Quick check: do we have enough total tons?
        const totalAvailable = lots.reduce((sum, lot) => sum + lot.tons, 0);

        if (totalAvailable < requiredTons) {
            return false;
        }

        // Check if any single lot meets spec
        for (const lot of lots) {
            if (lot.tons >= requiredTons) {
                const validation = await validateLotAgainstSpec(lot, spec);
                if (validation.valid) {
                    return true;
                }
            }
        }

        // If blending not allowed, return false
        if (!spec.blendAllowed) {
            return false;
        }

        // Quick blend check (simplified)
        const suggestion = await suggestBlend(lots, spec, requiredTons, { maxComponents: 2 });

        return suggestion.success && suggestion.candidates.some(c => c.meetsSpec);

    } catch (error) {
        console.error('Is blend feasible error:', error);
        return false;
    }
}

/**
 * Persist blend allocation
 */
async function persistBlendAllocation(planId, blend, userId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const allocations = [];

        for (const component of blend.components) {
            // Find and lock the lot
            const lot = await StockLot.findOne({ lotId: component.lotId }).session(session);

            if (!lot) {
                throw new Error(`Lot ${component.lotId} not found`);
            }

            if (lot.availableTons < component.takeTons) {
                throw new Error(`Insufficient tons in lot ${component.lotId}`);
            }

            // Reserve tons
            lot.availableTons -= component.takeTons;
            lot.reservedTons = (lot.reservedTons || 0) + component.takeTons;
            await lot.save({ session });

            // Create allocation record
            allocations.push({
                planId,
                lotId: component.lotId,
                gradeCode: component.gradeCode,
                allocatedTons: component.takeTons,
                percentage: component.pct,
                quality: {
                    ash_pct: lot.ash_pct,
                    cv_kcal_kg: lot.cv_kcal_kg,
                    sulfur_pct: lot.sulfur_pct
                },
                allocatedBy: userId,
                allocatedAt: new Date()
            });
        }

        await session.commitTransaction();

        return {
            success: true,
            allocations,
            blendId: `BLEND-${planId}-${Date.now()}`
        };

    } catch (error) {
        await session.abortTransaction();
        console.error('Persist blend allocation error:', error);
        throw error;
    } finally {
        session.endSession();
    }
}

/**
 * Apply tolerance to value
 */
function applyTolerance(value, tolerance, constraintType) {
    if (!tolerance) {
        return value;
    }

    if (constraintType === 'max') {
        return value + tolerance.tolerancePlus;
    } else if (constraintType === 'min') {
        return value - tolerance.toleranceMinus;
    }

    return value;
}

module.exports = {
    validateLotAgainstSpec,
    suggestBlend,
    computeBlendQuality,
    isBlendFeasible,
    persistBlendAllocation,
    applyTolerance
};
