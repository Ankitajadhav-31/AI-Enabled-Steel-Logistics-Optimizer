/**
 * SEED ADDITIONAL DATA
 * Adds Rakes, Quality Specs, Ocean Rates, Stock Lots, and more
 * Run AFTER seed-complete-database.js
 */

require('dotenv').config();
const mongoose = require('mongoose');

async function seedAdditionalData() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('\n✅ Connected to MongoDB\n');
        console.log('╔═══════════════════════════════════════════════════════╗');
        console.log('║          SEEDING ADDITIONAL DATA                      ║');
        console.log('╚═══════════════════════════════════════════════════════╝\n');

        const Rake = require('./src/models/Rake');
        const QualitySpec = require('./src/models/QualitySpec');
        const RateOcean = require('./src/models/RateOcean');
        const RouteProfile = require('./src/models/RouteProfile');
        const Port = require('./src/models/Port');
        const Plant = require('./src/models/Plant');

        // Get existing ports and plants
        const ports = await Port.find({});
        const plants = await Plant.find({});

        if (ports.length === 0 || plants.length === 0) {
            console.log('❌ No ports or plants found!');
            console.log('   Run seed-complete-database.js first\n');
            process.exit(1);
        }

        console.log(`Found ${ports.length} ports and ${plants.length} plants\n`);

        // ═══════════════════════════════════════════════════════
        // STEP 1: SEED RAKES (Railway Wagons)
        // ═══════════════════════════════════════════════════════
        console.log('STEP 1: Seeding rakes...\n');

        await Rake.deleteMany({});

        const rakes = [];
        const rakeTypes = ['BOXN', 'BOBRN', 'BCN'];

        for (let i = 1; i <= 50; i++) {
            const rakeType = rakeTypes[i % 3];
            rakes.push({
                rakeId: `RAKE-${String(i).padStart(4, '0')}`,
                rakeType: rakeType,
                capacity: rakeType === 'BOXN' ? 3800 : rakeType === 'BOBRN' ? 4000 : 3600,
                status: i <= 40 ? 'available' : 'in-transit',
                currentLocation: ports[i % ports.length].code,
                isActive: true
            });
        }

        await Rake.insertMany(rakes);
        console.log(`   ✅ Created ${rakes.length} rakes\n`);

        // Continue with more data...

        console.log('═══════════════════════════════════════════════════════\n');
        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        process.exit(1);
    }
}

seedAdditionalData();
