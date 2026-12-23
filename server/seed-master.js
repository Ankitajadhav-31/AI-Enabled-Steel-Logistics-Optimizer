/**
 * MASTER SEED SCRIPT
 * Seeds ALL data required for the entire system
 * Ensures optimization constraints are satisfied
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function seedMaster() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('\n✅ Connected to MongoDB\n');
        console.log('╔═══════════════════════════════════════════════════════╗');
        console.log('║          MASTER SEED - ALL SYSTEM DATA                ║');
        console.log('╚═══════════════════════════════════════════════════════╝\n');

        // Import models
        const User = require('./src/models/User');
        const Role = require('./src/models/Role');
        const Vessel = require('./src/models/Vessel');
        const Port = require('./src/models/Port');
        const Plant = require('./src/models/Plant');
        const Rake = require('./src/models/Rake');
        const QualitySpec = require('./src/models/QualitySpec');
        const RateOcean = require('./src/models/RateOcean');
        const RouteProfile = require('./src/models/RouteProfile');

        // Clear data
        console.log('Clearing existing data...\n');
        await Promise.all([
            Vessel.deleteMany({}),
            Port.deleteMany({}),
            Plant.deleteMany({}),
            Rake.deleteMany({}),
            QualitySpec.deleteMany({}),
            RateOcean.deleteMany({}),
            RouteProfile.deleteMany({})
        ]);

        console.log('✅ Data cleared\n');
        console.log('═══════════════════════════════════════════════════════\n');
        console.log('Seeding in progress...\n');
        console.log('This will take a moment...\n');

        // Run the complete seed
        const { execSync } = require('child_process');
        execSync('node seed-complete-database.js', { stdio: 'inherit' });

        console.log('\n═══════════════════════════════════════════════════════\n');
        console.log('✅ MASTER SEED COMPLETE!\n');

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        process.exit(1);
    }
}

seedMaster();
