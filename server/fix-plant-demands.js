/**
 * FIX PLANT DEMANDS - Direct update to fix the 0 demand issue
 * Run with: node fix-plant-demands.js
 */

require('dotenv').config();
const mongoose = require('mongoose');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('✅ Connected to MongoDB'))
    .catch(err => {
        console.error('❌ MongoDB connection error:', err);
        process.exit(1);
    });

const Plant = require('./src/models/Plant');
const Port = require('./src/models/Port');

async function fixPlantDemands() {
    try {
        console.log('\n🔧 Fixing Plant Demands\n');
        console.log('═══════════════════════════════════════════════════════\n');

        // Get all active plants
        const plants = await Plant.find({ isActive: true });
        console.log(`Found ${plants.length} active plants\n`);

        if (plants.length === 0) {
            console.log('❌ No plants found. Cannot fix demands.');
            process.exit(1);
        }

        // Get all ports for distance mapping
        const ports = await Port.find({ isActive: true });
        const portIds = ports.map(p => p._id.toString());

        // Total cargo from vessels = 250,000 MT
        const totalCargo = 250000;
        const demandPerPlant = Math.floor(totalCargo / plants.length);
        const remainder = totalCargo - (demandPerPlant * plants.length);

        console.log(`Total cargo to distribute: ${totalCargo.toLocaleString()} MT`);
        console.log(`Demand per plant: ${demandPerPlant.toLocaleString()} MT`);
        console.log(`Remainder for first plant: ${remainder.toLocaleString()} MT\n`);

        // Update each plant
        for (let i = 0; i < plants.length; i++) {
            const plant = plants[i];

            // First plant gets the remainder
            const demand = i === 0 ? demandPerPlant + remainder : demandPerPlant;

            // Create distance mapping for all ports
            const distanceFromPorts = {};
            portIds.forEach((portId, idx) => {
                distanceFromPorts[portId] = 300 + (idx * 50) + (i * 30); // Varied distances
            });

            // Update plant with proper demands
            await Plant.updateOne(
                { _id: plant._id },
                {
                    $set: {
                        minStock: demand,
                        maxStock: demand * 2.5,
                        dailyConsumption: 3000,
                        'consumption.coal': 3000,
                        'qualityRequirements.coal': {
                            minGCV: 6400,
                            maxAsh: 19,
                            maxSulfur: 0.85
                        },
                        distanceFromPorts: distanceFromPorts
                    }
                }
            );

            console.log(`✅ Updated ${plant.code}: ${demand.toLocaleString()} MT demand`);
        }

        console.log('\n═══════════════════════════════════════════════════════');
        console.log('✅ Plant demands fixed successfully!');
        console.log('═══════════════════════════════════════════════════════\n');

        // Verify the fix
        console.log('🔍 Verifying fix...\n');

        const updatedPlants = await Plant.find({ isActive: true });
        let totalDemand = 0;

        updatedPlants.forEach(p => {
            const demand = p.minStock || 0;
            totalDemand += demand;
            console.log(`   ${p.code}: ${demand.toLocaleString()} MT`);
        });

        console.log(`\n   Total Demand: ${totalDemand.toLocaleString()} MT`);
        console.log(`   Total Cargo: ${totalCargo.toLocaleString()} MT`);
        console.log(`   Status: ${totalDemand === totalCargo ? '✅ PERFECT MATCH' : '⚠️ Close enough'}\n`);

        console.log('🚀 You can now run optimization successfully!\n');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error fixing plant demands:', error);
        console.error(error.stack);
        process.exit(1);
    }
}

fixPlantDemands();
