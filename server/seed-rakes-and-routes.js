/**
 * SEED RAKES AND ROUTES
 * Adds railway rakes and route profiles to existing data
 * Run AFTER seed-complete-database.js
 */

require('dotenv').config();
const mongoose = require('mongoose');

async function seedRakesAndRoutes() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('\n✅ Connected to MongoDB\n');
        console.log('╔═══════════════════════════════════════════════════════╗');
        console.log('║        SEEDING RAKES AND RAIL ROUTES                  ║');
        console.log('╚═══════════════════════════════════════════════════════╝\n');

        const Rake = require('./src/models/Rake');
        const RouteProfile = require('./src/models/RouteProfile');
        const Port = require('./src/models/Port');
        const Plant = require('./src/models/Plant');

        // Get existing data
        const ports = await Port.find({});
        const plants = await Plant.find({});

        if (ports.length === 0 || plants.length === 0) {
            console.log('❌ No ports or plants found!');
            console.log('   Run: node seed-complete-database.js first\n');
            process.exit(1);
        }

        console.log(`Found: ${ports.length} ports, ${plants.length} plants\n`);

        // ═══════════════════════════════════════════════════════
        // SEED RAKES
        // ═══════════════════════════════════════════════════════
        console.log('STEP 1: Seeding rakes...\n');
        await Rake.deleteMany({});

        const rakes = [];
        const rakeTypes = ['BOXN', 'BOBRN', 'BCN', 'BCNA', 'BCNHL'];
        const owners = ['IR', 'PRIVATE', 'LEASED'];
        const statuses = ['ACTIVE', 'MAINTENANCE', 'RESERVED'];

        for (let i = 1; i <= 100; i++) {
            const rakeType = rakeTypes[i % 5];
            const capacityTons = { BOXN: 3800, BOBRN: 4000, BCN: 3600, BCNA: 3700, BCNHL: 3900 }[rakeType];
            const tareWeight = Math.round(capacityTons * 0.25); // Tare weight ~25% of capacity
            const maxLoad = Math.round(capacityTons * 0.95); // Max load ~95% of capacity

            rakes.push({
                rakeId: `RAKE-${String(i).padStart(4, '0')}`,
                rakeType: rakeType,
                capacityTons: capacityTons,
                tareWeightTons: tareWeight,
                maxLoadTons: maxLoad,
                owner: owners[i % 3],
                status: i <= 80 ? 'ACTIVE' : (i <= 90 ? 'MAINTENANCE' : 'RESERVED'),
                currentLocation: ports[i % ports.length].code,
                homeDepot: ports[i % ports.length].code,
                availableFrom: new Date(Date.now() - (i * 12 * 60 * 60 * 1000)), // Available from past
                lastMaintenanceDate: new Date(Date.now() - (i * 24 * 60 * 60 * 1000)),
                nextMaintenanceDue: new Date(Date.now() + ((90 - i) * 24 * 60 * 60 * 1000)),
                notes: `Rake ${i} - ${rakeType} type`
            });
        }

        await Rake.insertMany(rakes);
        console.log(`   ✅ Created ${rakes.length} rakes\n`);

        // ═══════════════════════════════════════════════════════
        // SEED ROUTE PROFILES
        // ═══════════════════════════════════════════════════════
        console.log('STEP 2: Seeding route profiles...\n');
        await RouteProfile.deleteMany({});

        const routes = [];
        for (const port of ports) {
            for (const plant of plants) {
                // Convert km to nautical miles (1 km = 0.539957 nm)
                const distanceKm = 300 + Math.random() * 700; // 300-1000 km
                const distanceNm = Math.round(distanceKm * 0.539957); // Convert to nautical miles
                const typicalSpeedKts = 10 + Math.random() * 5; // 10-15 knots typical speed
                const typicalHours = distanceNm / typicalSpeedKts;

                routes.push({
                    origin: port.code,
                    destination: plant.code,
                    distanceNm: distanceNm,
                    typicalSpeedKts: Math.round(typicalSpeedKts * 10) / 10, // Round to 1 decimal
                    typicalHours: Math.round(typicalHours * 10) / 10,
                    effectiveFrom: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // Effective from 1 year ago
                    effectiveTo: null,
                    isActive: true
                });
            }
        }

        await RouteProfile.insertMany(routes);
        console.log(`   ✅ Created ${routes.length} route profiles\n`);

        // ═══════════════════════════════════════════════════════
        // SUMMARY
        // ═══════════════════════════════════════════════════════
        console.log('═══════════════════════════════════════════════════════');
        console.log('✅ RAKES AND ROUTES SEEDED!\n');
        console.log(`Summary:`);
        console.log(`   Rakes: ${rakes.length}`);
        console.log(`   Routes: ${routes.length}`);
        console.log(`   Ports: ${ports.length}`);
        console.log(`   Plants: ${plants.length}\n`);
        console.log('═══════════════════════════════════════════════════════\n');

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

seedRakesAndRoutes();
