/**
 * COMPREHENSIVE DATABASE SEED - ALL DATA
 * Seeds all collections with balanced, constraint-compliant data
 * Run with: node seed-all-data.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Import all models
const User = require('./src/models/User');
const Role = require('./src/models/Role');
const Vessel = require('./src/models/Vessel');
const Port = require('./src/models/Port');
const Plant = require('./src/models/Plant');
const Rake = require('./src/models/Rake');
const Stock = require('./src/models/Stock');
const StockLot = require('./src/models/StockLot');
const QualitySpec = require('./src/models/QualitySpec');
const RateOcean = require('./src/models/RateOcean');
const RouteProfile = require('./src/models/RouteProfile');

async function seedAllData() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('\n✅ Connected to MongoDB\n');
        console.log('╔═══════════════════════════════════════════════════════╗');
        console.log('║     COMPREHENSIVE DATABASE SEED - ALL DATA            ║');
        console.log('╚═══════════════════════════════════════════════════════╝\n');

        // Clear existing data
        console.log('STEP 1: Clearing existing data...\n');
        await Promise.all([
            Vessel.deleteMany({}),
            Port.deleteMany({}),
            Plant.deleteMany({}),
            Rake.deleteMany({}),
            Stock.deleteMany({}),
            StockLot.deleteMany({}),
            QualitySpec.deleteMany({}),
            RateOcean.deleteMany({}),
            RouteProfile.deleteMany({})
        ]);
        console.log('   ✅ Cleared collections\n');

        // Continue in next part...
        console.log('Seeding data...\n');

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        process.exit(1);
    }
}

seedAllData();
