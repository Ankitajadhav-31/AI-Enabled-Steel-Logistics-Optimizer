/**
 * Seed Quality Management Data
 * 
 * Populates:
 * - QualitySpec (plant quality specifications)
 * - BlendRecipe (allowed blend recipes)
 * - PlantQualityDemand (current demands)
 * - QualityToleranceRule (tolerance rules)
 * - PortStockQuality (updates StockLot with quality attributes)
 */

const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Import models
const QualitySpec = require('../models/QualitySpec');
const BlendRecipe = require('../models/BlendRecipe');
const PlantQualityDemand = require('../models/PlantQualityDemand');
const QualityToleranceRule = require('../models/QualityToleranceRule');
const StockLot = require('../models/StockLot');

async function seedQualityData() {
    try {
        console.log('🧪 Starting quality data seeding...\n');

        // 1. Seed QualitySpec
        const qualitySpecsPath = path.join(__dirname, '../seed-data/QualitySpec.json');
        const qualitySpecsData = JSON.parse(fs.readFileSync(qualitySpecsPath, 'utf8'));

        for (const spec of qualitySpecsData) {
            // Convert propertyConstraints to Map
            const propertyConstraints = new Map(Object.entries(spec.propertyConstraints));

            await QualitySpec.findOneAndUpdate(
                { specId: spec.specId },
                { ...spec, propertyConstraints },
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted QualitySpec: ${spec.specId}`);
        }

        // 2. Seed BlendRecipe
        const blendRecipesPath = path.join(__dirname, '../seed-data/BlendRecipe.json');
        const blendRecipesData = JSON.parse(fs.readFileSync(blendRecipesPath, 'utf8'));

        for (const recipe of blendRecipesData) {
            // Convert computedTarget to Map if it exists
            if (recipe.computedTarget) {
                recipe.computedTarget = new Map(Object.entries(recipe.computedTarget));
            }

            await BlendRecipe.findOneAndUpdate(
                { recipeId: recipe.recipeId },
                recipe,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted BlendRecipe: ${recipe.recipeId}`);
        }

        // 3. Seed PlantQualityDemand
        const demandsPath = path.join(__dirname, '../seed-data/PlantQualityDemand.json');
        const demandsData = JSON.parse(fs.readFileSync(demandsPath, 'utf8'));

        for (const demand of demandsData) {
            await PlantQualityDemand.findOneAndUpdate(
                {
                    plantId: demand.plantId,
                    productType: demand.productType,
                    deliveryWindowStart: demand.deliveryWindowStart
                },
                demand,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted PlantQualityDemand: ${demand.plantId} - ${demand.productType}`);
        }

        // 4. Seed QualityToleranceRule
        const toleranceRulesPath = path.join(__dirname, '../seed-data/QualityToleranceRule.json');
        const toleranceRulesData = JSON.parse(fs.readFileSync(toleranceRulesPath, 'utf8'));

        for (const rule of toleranceRulesData) {
            await QualityToleranceRule.findOneAndUpdate(
                {
                    name: rule.name,
                    productType: rule.productType,
                    property: rule.property
                },
                rule,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted QualityToleranceRule: ${rule.name}`);
        }

        // 5. Update StockLot with quality attributes
        const stockQualityPath = path.join(__dirname, '../seed-data/PortStockQuality.json');
        const stockQualityData = JSON.parse(fs.readFileSync(stockQualityPath, 'utf8'));

        for (const lot of stockQualityData) {
            // Check if lot exists, if not create it
            const existingLot = await StockLot.findOne({ lotId: lot.lotId });

            if (existingLot) {
                // Update existing lot with quality attributes
                await StockLot.findOneAndUpdate(
                    { lotId: lot.lotId },
                    {
                        ash_pct: lot.ash_pct,
                        cv_kcal_kg: lot.cv_kcal_kg,
                        sulfur_pct: lot.sulfur_pct,
                        moisture_pct: lot.moisture_pct,
                        caO_pct: lot.caO_pct,
                        purity_pct: lot.purity_pct,
                        siO2_pct: lot.siO2_pct,
                        gradeCode: lot.gradeCode
                    },
                    { new: true }
                );
                console.log(`✅ Updated StockLot quality: ${lot.lotId}`);
            } else {
                // Create new lot
                await StockLot.create(lot);
                console.log(`✅ Created StockLot: ${lot.lotId}`);
            }
        }

        console.log('\n✨ Quality data seeding completed successfully!');
        console.log('\nSummary:');
        console.log(`- QualitySpecs: ${qualitySpecsData.length}`);
        console.log(`- BlendRecipes: ${blendRecipesData.length}`);
        console.log(`- PlantQualityDemands: ${demandsData.length}`);
        console.log(`- QualityToleranceRules: ${toleranceRulesData.length}`);
        console.log(`- StockLots with Quality: ${stockQualityData.length}`);

        return {
            success: true,
            counts: {
                qualitySpecs: qualitySpecsData.length,
                blendRecipes: blendRecipesData.length,
                plantDemands: demandsData.length,
                toleranceRules: toleranceRulesData.length,
                stockLots: stockQualityData.length
            }
        };

    } catch (error) {
        console.error('❌ Error seeding quality data:', error);
        throw error;
    }
}

// Run if called directly
if (require.main === module) {
    // Load environment variables from server/.env
    require('dotenv').config({ path: path.join(__dirname, '../../.env') });

    const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/logistics-db';
    console.log('Connecting to:', dbUri.includes('mongodb+srv') ? 'MongoDB Atlas' : 'Local MongoDB');

    mongoose.connect(dbUri)
        .then(() => {
            console.log('📦 Connected to MongoDB');
            return seedQualityData();
        })
        .then(() => {
            console.log('✅ Seeding complete');
            process.exit(0);
        })
        .catch(error => {
            console.error('❌ Seeding failed:', error);
            process.exit(1);
        });
}

module.exports = seedQualityData;
