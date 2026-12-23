/**
 * Quick check - what's actually in the database right now
 */

require('dotenv').config();
const mongoose = require('mongoose');

async function quickCheck() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected\n');

        const Plant = require('./src/models/Plant');
        const Vessel = require('./src/models/Vessel');

        // Check one plant
        const plant = await Plant.findOne({ isActive: true });
        console.log('📊 Sample Plant Data:');
        console.log(`   Code: ${plant.code}`);
        console.log(`   minStock: ${plant.minStock} MT`);
        console.log(`   maxStock: ${plant.maxStock} MT`);
        console.log(`   dailyConsumption: ${plant.dailyConsumption} MT`);
        console.log(`   thresholds.minCoalStock: ${plant.thresholds?.minCoalStock} MT\n`);

        // Check all plants
        const plants = await Plant.find({ isActive: true });
        const totalDemand = plants.reduce((sum, p) => sum + (p.minStock || 0), 0);
        console.log(`📊 All Plants:`);
        console.log(`   Count: ${plants.length}`);
        console.log(`   Total minStock: ${totalDemand.toLocaleString()} MT\n`);

        // Check vessels
        const vessels = await Vessel.find({
            status: { $in: ['in-transit', 'arrived', 'scheduled'] },
            vesselCode: { $regex: /^OPT-/ }
        });
        const totalCargo = vessels.reduce((sum, v) => sum + (v.cargo?.quantity || 0), 0);
        console.log(`🚢 Vessels:`);
        console.log(`   Count: ${vessels.length}`);
        console.log(`   Total Cargo: ${totalCargo.toLocaleString()} MT\n`);

        console.log('═══════════════════════════════════════');
        if (totalDemand === 0) {
            console.log('❌ PROBLEM: minStock is still 0!');
            console.log('\n💡 SOLUTION:');
            console.log('   1. RESTART your backend server (Ctrl+C then npm start)');
            console.log('   2. Run: node seed-optimization-data-fixed.js');
        } else if (totalDemand === totalCargo) {
            console.log('✅ DATA IS CORRECT!');
            console.log('\nIf optimization still fails, the issue is elsewhere.');
            console.log('Check Python service logs for details.');
        } else {
            console.log(`⚠️  MISMATCH: ${totalCargo} MT cargo vs ${totalDemand} MT demand`);
            console.log('\nRun: node seed-optimization-data-fixed.js');
        }
        console.log('═══════════════════════════════════════\n');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

quickCheck();
