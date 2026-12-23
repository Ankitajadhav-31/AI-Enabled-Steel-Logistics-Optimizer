/**
 * Add minStock and maxStock fields to plants
 * These fields are needed by the optimization service but don't exist in the schema
 */

require('dotenv').config();
const mongoose = require('mongoose');

async function addMinStockField() {
    // Connect to MongoDB first
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');
    try {
        console.log('\n🔧 Adding minStock and maxStock fields to plants\n');
        console.log('═══════════════════════════════════════════════════════\n');

        const db = mongoose.connection.db;
        const plantsCollection = db.collection('plants');

        // Get all active plants
        const plants = await plantsCollection.find({ isActive: true }).toArray();
        console.log(`Found ${plants.length} active plants\n`);

        if (plants.length === 0) {
            console.log('❌ No plants found');
            process.exit(1);
        }

        // Total cargo = 250,000 MT
        const totalCargo = 250000;
        const demandPerPlant = Math.floor(totalCargo / plants.length);
        const remainder = totalCargo - (demandPerPlant * plants.length);

        // Get all ports for distance mapping
        const portsCollection = db.collection('ports');
        const ports = await portsCollection.find({ isActive: true }).toArray();
        const portIds = ports.map(p => p._id.toString());

        console.log('Updating plants with minStock and maxStock fields:\n');

        for (let i = 0; i < plants.length; i++) {
            const plant = plants[i];
            const demand = i === 0 ? demandPerPlant + remainder : demandPerPlant;

            // Create distance mapping
            const distanceFromPorts = {};
            portIds.forEach((portId, idx) => {
                distanceFromPorts[portId] = 300 + (idx * 50) + (i * 30);
            });

            // Update using native MongoDB operations
            await plantsCollection.updateOne(
                { _id: plant._id },
                {
                    $set: {
                        minStock: demand,
                        maxStock: demand * 2.5,
                        dailyConsumption: 3000,
                        'qualityRequirements.coal': {
                            minGCV: 6400,
                            maxAsh: 19,
                            maxSulfur: 0.85
                        },
                        distanceFromPorts: distanceFromPorts
                    }
                }
            );

            console.log(`   ✅ ${plant.code}: minStock = ${demand.toLocaleString()} MT, maxStock = ${(demand * 2.5).toLocaleString()} MT`);
        }

        console.log('\n═══════════════════════════════════════════════════════');
        console.log('✅ Fields added successfully!\n');

        // Verify
        console.log('🔍 Verifying...\n');
        const updatedPlants = await plantsCollection.find({ isActive: true }).toArray();

        let totalDemand = 0;
        updatedPlants.forEach(p => {
            const demand = p.minStock || 0;
            totalDemand += demand;
            console.log(`   ${p.code}: minStock = ${demand.toLocaleString()} MT`);
        });

        console.log(`\n   Total Demand: ${totalDemand.toLocaleString()} MT`);
        console.log(`   Total Cargo: ${totalCargo.toLocaleString()} MT`);
        console.log(`   Status: ${totalDemand === totalCargo ? '✅ PERFECT MATCH' : '❌ MISMATCH'}\n`);

        if (totalDemand === totalCargo) {
            console.log('🚀 Optimization should now work!\n');
        } else {
            console.log('⚠️  There is still a mismatch. Please check the data.\n');
        }

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error);
        console.error(error.stack);
        process.exit(1);
    }
}

addMinStockField().catch(err => {
    console.error('❌ Fatal error:', err);
    process.exit(1);
});
