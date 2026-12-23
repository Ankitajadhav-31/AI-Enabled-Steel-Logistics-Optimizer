/**
 * Seed Plan Lifecycle Data
 */

const mongoose = require('mongoose');
const Plan = require('../models/Plan');
const PlanVersion = require('../models/PlanVersion');
const PlanLifecycleLog = require('../models/PlanLifecycleLog');
const plansData = require('../seed-data/lifecycle/plans_seed.json');
const versionsData = require('../seed-data/lifecycle/plan_versions_seed.json');
const logsData = require('../seed-data/lifecycle/lifecycle_logs_seed.json');

async function seedPlanLifecycle() {
    try {
        console.log('🌱 Seeding Plan Lifecycle data...');

        // Clear existing data
        await Plan.deleteMany({});
        await PlanVersion.deleteMany({});
        await PlanLifecycleLog.deleteMany({});

        // Insert plans
        await Plan.insertMany(plansData);
        console.log(`✅ Inserted ${plansData.length} plans`);

        // Insert versions
        await PlanVersion.insertMany(versionsData);
        console.log(`✅ Inserted ${versionsData.length} plan versions`);

        // Insert logs
        await PlanLifecycleLog.insertMany(logsData);
        console.log(`✅ Inserted ${logsData.length} lifecycle logs`);

        console.log('✅ Plan Lifecycle seed completed successfully');
    } catch (error) {
        console.error('❌ Plan Lifecycle seed failed:', error);
        throw error;
    }
}

// Run if called directly
if (require.main === module) {
    const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics';

    mongoose.connect(dbUri)
        .then(() => {
            console.log('📦 Connected to MongoDB');
            return seedPlanLifecycle();
        })
        .then(() => {
            console.log('🎉 Seeding complete');
            process.exit(0);
        })
        .catch((error) => {
            console.error('💥 Seeding failed:', error);
            process.exit(1);
        });
}

module.exports = seedPlanLifecycle;
