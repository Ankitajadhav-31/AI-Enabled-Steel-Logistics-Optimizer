/**
 * Diagnose what data is being sent to the optimizer
 */

require('dotenv').config();
const mongoose = require('mongoose');

async function diagnose() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB\n');

        const Vessel = require('./src/models/Vessel');
        const Port = require('./src/models/Port');
        const Plant = require('./src/models/Plant');

        // Fetch data exactly like optimization service does
        const vessels = await Vessel.find({
            status: { $in: ['in-transit', 'arrived', 'scheduled'] }
        });

        const ports = await Port.find({ isActive: true });
        const plants = await Plant.find({ isActive: true });

        console.log('═══════════════════════════════════════════════════════');
        console.log('📊 DATA THAT WILL BE SENT TO OPTIMIZER:\n');

        // Check vessels
        const optVessels = vessels.filter(v => v.vesselCode?.startsWith('OPT-'));
        console.log(`🚢 VESSELS (${optVessels.length}):`);
        let totalCargo = 0;
        optVessels.forEach(v => {
            const cargo = v.cargo?.quantity || 0;
            totalCargo += cargo;
            console.log(`   ${v.vesselCode}: ${cargo.toLocaleString()} MT`);
        });
        console.log(`   Total: ${totalCargo.toLocaleString()} MT\n`);

        // Check plants - THIS IS CRITICAL
        console.log(`🏭 PLANTS (${plants.length}):`);
        let totalDemand = 0;
        let totalMinStock = 0;
        plants.forEach(p => {
            const minStock = p.minStock || 0;
            const demand = p.minStock || 0; // This is what optimizer uses
            totalDemand += demand;
            totalMinStock += minStock;
            console.log(`   ${p.code}:`);
            console.log(`      minStock: ${minStock.toLocaleString()} MT`);
            console.log(`      Will use as demand: ${demand.toLocaleString()} MT`);
        });
        console.log(`   Total Demand: ${totalDemand.toLocaleString()} MT\n`);

        // Check ports
        console.log(`⚓ PORTS (${ports.length}):`);
        ports.slice(0, 3).forEach(p => {
            console.log(`   ${p.code}: ${(p.capacity?.coal || 0).toLocaleString()} MT capacity`);
        });
        if (ports.length > 3) console.log(`   ... and ${ports.length - 3} more\n`);

        // CONSTRAINT ANALYSIS
        console.log('═══════════════════════════════════════════════════════');
        console.log('🔍 CONSTRAINT ANALYSIS:\n');

        // 1. Supply vs Demand
        console.log('1️⃣  Supply-Demand Balance:');
        console.log(`   Supply (vessels): ${totalCargo.toLocaleString()} MT`);
        console.log(`   Demand (plants):  ${totalDemand.toLocaleString()} MT`);
        const balance = totalCargo === totalDemand;
        console.log(`   Status: ${balance ? '✅ MATCH' : '❌ MISMATCH'}`);
        if (!balance) {
            console.log(`   Difference: ${Math.abs(totalCargo - totalDemand).toLocaleString()} MT`);
        }
        console.log('');

        // 2. Check if demand is 0
        if (totalDemand === 0) {
            console.log('❌ CRITICAL ISSUE: All plant demands are 0!');
            console.log('\n🔧 ROOT CAUSE:');
            console.log('   The minStock field is not set in the database.\n');
            console.log('💡 SOLUTION:');
            console.log('   1. Make sure you RESTARTED the backend server after schema change');
            console.log('   2. Run: node seed-optimization-data-fixed.js');
            console.log('   3. Run this script again to verify\n');
        }

        // 3. Quality matching
        let qualityIssues = 0;
        optVessels.forEach(v => {
            plants.forEach(p => {
                const vQual = v.quality || {};
                const pQual = p.qualityRequirements?.coal || {};

                const gcvOk = (vQual.gcv || 0) >= (pQual.minGCV || 0);
                const ashOk = (vQual.ash || 100) <= (pQual.maxAsh || 100);
                const sulfurOk = (vQual.sulfur || 100) <= (pQual.maxSulfur || 100);

                if (!gcvOk || !ashOk || !sulfurOk) {
                    qualityIssues++;
                }
            });
        });

        const totalCombos = optVessels.length * plants.length;
        const matchRate = totalCombos > 0 ? ((totalCombos - qualityIssues) / totalCombos * 100) : 0;

        console.log('2️⃣  Quality Matching:');
        console.log(`   Matches: ${totalCombos - qualityIssues} of ${totalCombos}`);
        console.log(`   Match Rate: ${matchRate.toFixed(1)}%`);
        console.log(`   Status: ${matchRate >= 80 ? '✅ GOOD' : '❌ POOR'}\n`);

        // 4. Port capacity
        const totalPortCap = ports.reduce((sum, p) => sum + (p.capacity?.coal || 0), 0);
        console.log('3️⃣  Port Capacity:');
        console.log(`   Total: ${totalPortCap.toLocaleString()} MT`);
        console.log(`   Cargo: ${totalCargo.toLocaleString()} MT`);
        console.log(`   Status: ${totalPortCap > totalCargo ? '✅ SUFFICIENT' : '❌ INSUFFICIENT'}\n`);

        // FINAL VERDICT
        console.log('═══════════════════════════════════════════════════════');
        if (totalDemand === 0) {
            console.log('❌ WILL FAIL: Plant demands are 0');
            console.log('\n👉 RESTART SERVER + RESEED');
        } else if (!balance) {
            console.log('❌ WILL FAIL: Supply ≠ Demand');
            console.log('\n👉 RESEED DATABASE');
        } else if (matchRate < 80) {
            console.log('❌ WILL FAIL: Poor quality matching');
            console.log('\n👉 RELAX QUALITY CONSTRAINTS');
        } else {
            console.log('✅ SHOULD WORK: All constraints look good');
            console.log('\nIf it still fails, check:');
            console.log('   - Python optimizer logs');
            console.log('   - Rail capacity constraints');
            console.log('   - Sequential discharge rules');
        }
        console.log('═══════════════════════════════════════════════════════\n');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

diagnose();
