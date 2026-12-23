/**
 * Quality Management Routes
 * 
 * Endpoints for quality validation, blend suggestions, and allocation
 */

const express = require('express');
const router = express.Router();
const QualitySpec = require('../models/QualitySpec');
const BlendRecipe = require('../models/BlendRecipe');
const PlantQualityDemand = require('../models/PlantQualityDemand');
const QualityToleranceRule = require('../models/QualityToleranceRule');
const StockLot = require('../models/StockLot');

// Test endpoint to verify routes are loaded
router.get('/test', (req, res) => {
    res.json({ message: 'Quality routes are working!', timestamp: new Date() });
});

/**
 * POST /api/quality/validate-lot
 * Validate a lot against plant quality specifications
 */
router.post('/validate-lot', async (req, res) => {
    try {
        const { lotId, plantId } = req.body;

        // Get the lot
        const lot = await StockLot.findOne({ lotId });
        if (!lot) {
            return res.status(404).json({ error: 'Lot not found' });
        }

        // Get plant quality spec
        const spec = await QualitySpec.findOne({
            plantId,
            productType: lot.productType || 'COAL',
            isActive: true
        });

        if (!spec) {
            return res.status(404).json({ error: 'Quality specification not found for plant' });
        }

        // Validate each property constraint
        const violations = [];
        const warnings = [];

        for (const [property, constraint] of spec.propertyConstraints) {
            const lotValue = lot[property];

            if (lotValue === undefined || lotValue === null) {
                warnings.push({ property, message: 'Property not measured in lot' });
                continue;
            }

            // Check min constraint
            if (constraint.min !== undefined && lotValue < constraint.min) {
                violations.push({
                    property,
                    constraint: 'min',
                    required: constraint.min,
                    actual: lotValue,
                    deviation: constraint.min - lotValue
                });
            }

            // Check max constraint
            if (constraint.max !== undefined && lotValue > constraint.max) {
                violations.push({
                    property,
                    constraint: 'max',
                    required: constraint.max,
                    actual: lotValue,
                    deviation: lotValue - constraint.max
                });
            }
        }

        const isValid = violations.length === 0;

        res.json({
            lotId,
            plantId,
            isValid,
            violations,
            warnings,
            spec: {
                specId: spec.specId,
                constraints: Object.fromEntries(spec.propertyConstraints)
            },
            lotProperties: {
                ash_pct: lot.ash_pct,
                cv_kcal_kg: lot.cv_kcal_kg,
                sulfur_pct: lot.sulfur_pct,
                moisture_pct: lot.moisture_pct,
                caO_pct: lot.caO_pct,
                purity_pct: lot.purity_pct,
                siO2_pct: lot.siO2_pct
            }
        });

    } catch (error) {
        console.error('Validate lot error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/quality/suggest-blend
 * Suggest blend combinations to meet plant specifications
 */
router.post('/suggest-blend', async (req, res) => {
    try {
        const { plantId, requiredTons, portCode, maxComponents = 3 } = req.body;

        // Get plant quality spec
        const spec = await QualitySpec.findOne({
            plantId,
            isActive: true
        });

        if (!spec) {
            return res.status(404).json({ error: 'Quality specification not found for plant' });
        }

        // Get available lots (optionally filtered by port)
        // Note: availableTons is a virtual field, so we use $expr to calculate it
        const query = {
            status: 'AVAILABLE',
            $expr: { $gt: [{ $subtract: ['$tons', '$usedTons'] }, 0] }
        };
        if (portCode) {
            query.portCode = portCode;
        }

        const availableLots = await StockLot.find(query);

        if (availableLots.length === 0) {
            return res.json({
                suggestions: [],
                message: 'No available lots found'
            });
        }

        // Get existing blend recipes for this plant
        const recipes = await BlendRecipe.find({
            plantId,
            isActive: true
        });

        const suggestions = [];

        // Strategy 1: Try existing recipes
        for (const recipe of recipes) {
            const blend = await tryRecipe(recipe, availableLots, requiredTons, spec);
            if (blend) {
                suggestions.push({
                    type: 'RECIPE',
                    recipeId: recipe.recipeId,
                    recipeName: recipe.name,
                    ...blend
                });
            }
        }

        // Strategy 2: Try single lots
        for (const lot of availableLots) {
            if (lot.availableTons >= requiredTons) {
                const validation = validateLotAgainstSpec(lot, spec);
                if (validation.isValid) {
                    suggestions.push({
                        type: 'SINGLE_LOT',
                        components: [{
                            lotId: lot.lotId,
                            tons: requiredTons,
                            percentage: 100
                        }],
                        totalTons: requiredTons,
                        estimatedQuality: extractQualityProps(lot),
                        isValid: true,
                        score: 100
                    });
                }
            }
        }

        // Strategy 3: Simple two-component blends (if no recipes worked)
        if (suggestions.length < 3 && availableLots.length >= 2) {
            const simpleBlends = generateSimpleBlends(availableLots, requiredTons, spec, maxComponents);
            suggestions.push(...simpleBlends);
        }

        // Sort by score (descending)
        suggestions.sort((a, b) => (b.score || 0) - (a.score || 0));

        res.json({
            plantId,
            requiredTons,
            spec: {
                specId: spec.specId,
                constraints: Object.fromEntries(spec.propertyConstraints)
            },
            suggestions: suggestions.slice(0, 5), // Top 5 suggestions
            availableLotsCount: availableLots.length
        });

    } catch (error) {
        console.error('Suggest blend error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/quality/allocate-blend
 * Allocate and reserve lots for a blend
 */
router.post('/allocate-blend', async (req, res) => {
    try {
        const { planId, blend } = req.body;

        if (!blend || !blend.components || blend.components.length === 0) {
            return res.status(400).json({ error: 'Invalid blend data' });
        }

        const allocations = [];

        // Reserve each component
        for (const component of blend.components) {
            const lot = await StockLot.findOne({ lotId: component.lotId });

            if (!lot) {
                return res.status(404).json({
                    error: `Lot ${component.lotId} not found`
                });
            }

            if (lot.availableTons < component.tons) {
                return res.status(400).json({
                    error: `Insufficient stock in lot ${component.lotId}. Available: ${lot.availableTons}, Required: ${component.tons}`
                });
            }

            // Update lot availability
            lot.availableTons -= component.tons;
            if (lot.availableTons === 0) {
                lot.status = 'ALLOCATED';
            }
            await lot.save();

            allocations.push({
                lotId: component.lotId,
                allocatedTons: component.tons,
                remainingTons: lot.availableTons
            });
        }

        res.json({
            success: true,
            planId,
            allocations,
            totalAllocated: blend.components.reduce((sum, c) => sum + c.tons, 0)
        });

    } catch (error) {
        console.error('Allocate blend error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/quality/specs
 * Get all quality specifications
 */
router.get('/specs', async (req, res) => {
    try {
        const { plantId, productType, isActive } = req.query;

        const query = {};
        if (plantId) query.plantId = plantId;
        if (productType) query.productType = productType;
        if (isActive !== undefined) query.isActive = isActive === 'true';

        console.log('GET /specs - Query:', query);
        console.log('QualitySpec model collection:', QualitySpec.collection.name);

        const specs = await QualitySpec.find(query).sort({ plantId: 1 });
        console.log('Found specs:', specs.length);

        // Convert Map to Object for JSON response
        const specsData = specs.map(spec => {
            const obj = spec.toObject();
            console.log('Processing spec:', obj.specId, 'propertyConstraints type:', typeof obj.propertyConstraints);

            // Handle Map conversion
            if (obj.propertyConstraints instanceof Map) {
                obj.propertyConstraints = Object.fromEntries(obj.propertyConstraints);
            } else if (obj.propertyConstraints && typeof obj.propertyConstraints === 'object') {
                // Already an object, keep as is
                obj.propertyConstraints = obj.propertyConstraints;
            }

            return obj;
        });

        console.log('Returning specs:', specsData.length);
        res.json(specsData);
    } catch (error) {
        console.error('Get specs error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/quality/blend-recipes
 * Get blend recipes
 */
router.get('/blend-recipes', async (req, res) => {
    try {
        const { plantId, productType, isActive } = req.query;

        const query = {};
        if (plantId) query.plantId = plantId;
        if (productType) query.productType = productType;
        if (isActive !== undefined) query.isActive = isActive === 'true';

        const recipes = await BlendRecipe.find(query).sort({ plantId: 1 });

        // Convert Map to Object for JSON response
        const recipesData = recipes.map(recipe => {
            const obj = recipe.toObject();
            if (obj.computedTarget) {
                obj.computedTarget = Object.fromEntries(recipe.computedTarget);
            }
            return obj;
        });

        res.json(recipesData);
    } catch (error) {
        console.error('Get blend recipes error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/quality/plant-demands
 * Get plant quality demands
 */
router.get('/plant-demands', async (req, res) => {
    try {
        const { plantId, status } = req.query;

        const query = {};
        if (plantId) query.plantId = plantId;
        if (status) query.status = status;

        const demands = await PlantQualityDemand.find(query)
            .sort({ deliveryWindowStart: 1 });

        res.json(demands);
    } catch (error) {
        console.error('Get plant demands error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/quality/port-stock/:portCode
 * Get port stock with quality attributes
 */
router.get('/port-stock/:portCode', async (req, res) => {
    try {
        const { portCode } = req.params;

        const lots = await StockLot.find({
            portCode,
            status: 'AVAILABLE'
        }).sort({ arrivalAtPort: -1 });

        res.json(lots);
    } catch (error) {
        console.error('Get port stock quality error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/quality/tolerance-rules
 * Get tolerance rules
 */
router.get('/tolerance-rules', async (req, res) => {
    try {
        const { productType } = req.query;

        const query = { isActive: true };
        if (productType) query.productType = productType;

        const rules = await QualityToleranceRule.find(query);

        res.json(rules);
    } catch (error) {
        console.error('Get tolerance rules error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Helper functions

function validateLotAgainstSpec(lot, spec) {
    const violations = [];

    for (const [property, constraint] of spec.propertyConstraints) {
        const lotValue = lot[property];

        if (lotValue === undefined || lotValue === null) continue;

        if (constraint.min !== undefined && lotValue < constraint.min) {
            violations.push({ property, type: 'min', required: constraint.min, actual: lotValue });
        }
        if (constraint.max !== undefined && lotValue > constraint.max) {
            violations.push({ property, type: 'max', required: constraint.max, actual: lotValue });
        }
    }

    return { isValid: violations.length === 0, violations };
}

function extractQualityProps(lot) {
    return {
        ash_pct: lot.ash_pct,
        cv_kcal_kg: lot.cv_kcal_kg,
        sulfur_pct: lot.sulfur_pct,
        moisture_pct: lot.moisture_pct,
        caO_pct: lot.caO_pct,
        purity_pct: lot.purity_pct,
        siO2_pct: lot.siO2_pct
    };
}

async function tryRecipe(recipe, availableLots, requiredTons, spec) {
    // Simple implementation: try to match recipe components with available lots
    const components = [];

    for (const recipeComp of recipe.components) {
        const matchingLot = availableLots.find(lot =>
            lot.gradeCode === recipeComp.gradeCode &&
            lot.availableTons > 0
        );

        if (!matchingLot) return null;

        const tons = requiredTons * recipeComp.minPct;
        if (matchingLot.availableTons < tons) return null;

        components.push({
            lotId: matchingLot.lotId,
            gradeCode: matchingLot.gradeCode,
            tons,
            percentage: recipeComp.minPct * 100
        });
    }

    return {
        components,
        totalTons: requiredTons,
        estimatedQuality: recipe.computedTarget ? Object.fromEntries(recipe.computedTarget) : {},
        isValid: true,
        score: 95
    };
}

function generateSimpleBlends(lots, requiredTons, spec, maxComponents) {
    // Simple two-component blend generation
    const blends = [];

    for (let i = 0; i < lots.length && blends.length < 3; i++) {
        for (let j = i + 1; j < lots.length && blends.length < 3; j++) {
            const lot1 = lots[i];
            const lot2 = lots[j];

            // Try 50-50 blend
            const tons1 = requiredTons * 0.5;
            const tons2 = requiredTons * 0.5;

            if (lot1.availableTons >= tons1 && lot2.availableTons >= tons2) {
                const blendedQuality = computeBlendedQuality([
                    { lot: lot1, weight: 0.5 },
                    { lot: lot2, weight: 0.5 }
                ]);

                const validation = validateQualityAgainstSpec(blendedQuality, spec);

                if (validation.isValid) {
                    blends.push({
                        type: 'SIMPLE_BLEND',
                        components: [
                            { lotId: lot1.lotId, tons: tons1, percentage: 50 },
                            { lotId: lot2.lotId, tons: tons2, percentage: 50 }
                        ],
                        totalTons: requiredTons,
                        estimatedQuality: blendedQuality,
                        isValid: true,
                        score: 80
                    });
                }
            }
        }
    }

    return blends;
}

function computeBlendedQuality(components) {
    const blended = {};
    const properties = ['ash_pct', 'cv_kcal_kg', 'sulfur_pct', 'moisture_pct', 'caO_pct', 'purity_pct', 'siO2_pct'];

    for (const prop of properties) {
        let sum = 0;
        let count = 0;

        for (const comp of components) {
            if (comp.lot[prop] !== undefined && comp.lot[prop] !== null) {
                sum += comp.lot[prop] * comp.weight;
                count++;
            }
        }

        if (count > 0) {
            blended[prop] = parseFloat(sum.toFixed(2));
        }
    }

    return blended;
}

function validateQualityAgainstSpec(quality, spec) {
    const violations = [];

    for (const [property, constraint] of spec.propertyConstraints) {
        const value = quality[property];

        if (value === undefined || value === null) continue;

        if (constraint.min !== undefined && value < constraint.min) {
            violations.push({ property, type: 'min' });
        }
        if (constraint.max !== undefined && value > constraint.max) {
            violations.push({ property, type: 'max' });
        }
    }

    return { isValid: violations.length === 0, violations };
}

module.exports = router;
