/**
 * COMPLETE FIX AND TEST - Diagnose and fix all optimization issues
 * Run with: node complete-fix-and-test.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('✅ Connected to MongoDB'))
    .catch(err => {
        console.error('❌ MongoDB connection error:', err);
        process.exit(1);
    });

const Vessel = require('./src/models/Vessel');
const Port = require('./src/models/Port');
const Plant = require('./src/models/Plant');

async function completeFixAndTest() {
    try {
        console.log('\n🔧 COMPLETE OPTIMIZATION FIX AND TEST\n');
        console.log('═══════════════════════════════════════════════════════\n');

        // STEP 1: Check current state
        console.log('📊 STEP 1: Checking current database state...\n');

        const vessels = await Vessel.find({
            status: { $in: ['in-transit', 'arrived', 'scheduled'] }
        });
        const optVessels = vessels.filter(v => v.vesselCode?.startsWith('OPT-'));
        const totalCargo = optVessels.reduce((sum, v) => sum + (v.cargo?.quantity || 0), 0);

        const ports = await Port.find({ isActive: true });
        const plants = await Plant.find({ isActive: true });
        const totalDemand = plants.reduce((sum, p) => sum + (p.minStock || 0), 0);

        console.log(`   Vessels (OPT-*): ${optVessels.length}`);
        console.log(`   Total Cargo: ${totalCargo.toLocaleString()} MT`);
        console.log(`   Plants: ${plants.length}`);
        console.log(`   Total Demand: ${totalDemand.toLocaleString()} MT`);
        console.log(`   Ports: ${ports.length}\n`);

        // STEP 2: Fix issues
        let needsFix = false;

        if (optVessels.length === 0) {
            console.log('❌ No optimized vessels found. Creating them...\n');
            needsFix = true;

            // Delete old test vessels
            await Vessel.deleteMany({ vesselCode: { $regex: /^OPT-/ } });

            // Create new vessels
            const now = new Date();
            const newVessels = [
                {
                    vesselName: 'MV Optimized Express',
                    vesselCode: 'OPT-V001',
                    imo: 'IMO9100001',
                    cargo: { type: 'coking-coal', quantity: 60000, origin: 'Australia', supplier: 'Coal International' },
                    quality: { gcv: 6800, ash: 10, sulfur: 0.6, moisture: 8 },
                    laycan: {
                        start: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
                        end: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000)
                    },
                    eta: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
                    status: 'in-transit',
                    vesselType: 'Panamax',
                    costs: { oceanFreight: 15 },
                    charterRate: 12000
                },
                {
                    vesselName: 'MV Optimized Carrier',
                    vesselCode: 'OPT-V002',
                    imo: 'IMO9100002',
                    cargo: { type: 'coking-coal', quantity: 55000, origin: 'Australia', supplier: 'Coal International' },
                    quality: { gcv: 6600, ash: 12, sulfur: 0.7, moisture: 9 },
                    laycan: {
                        start: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
                        end: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000)
                    },
                    eta: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
                    status: 'in-transit',
                    vesselType: 'Panamax',
                    costs: { oceanFreight: 16 },
                    charterRate: 11500
                },
                {
                    vesselName: 'MV Optimized Freight',
                    vesselCode: 'OPT-V003',
                    imo: 'IMO9100003',
                    cargo: { type: 'coking-coal', quantity: 50000, origin: 'Australia', supplier: 'Coal International' },
                    quality: { gcv: 7000, ash: 9, sulfur: 0.5, moisture: 7 },
                    laycan: {
                        start: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
                        end: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
                    },
                    eta: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
                    status: 'in-transit',
                    vesselType: 'Capesize',
                    costs: { oceanFreight: 14 },
                    charterRate: 15000
                },
                {
                    vesselName: 'MV Optimized Master',
                    vesselCode: 'OPT-V004',
                    imo: 'IMO9100004',
                    cargo: { type: 'coking-coal', quantity: 45000, origin: 'Australia', supplier: 'Coal International' },
                    quality: { gcv: 6700, ash: 11, sulfur: 0.65, moisture: 8.5 },
                    laycan: {
                        start: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
                        end: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000)
                    },
                    eta: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000),
                    status: 'in-transit',
                    vesselType: 'Panamax',
                    costs: { oceanFreight: 15.5 },
                    charterRate: 11800
                },
                {
                    vesselName: 'MV Optimized King',
                    vesselCode: 'OPT-V005',
                    imo: 'IMO9100005',
                    cargo: { type: 'coking-coal', quantity: 40000, origin: 'Australia', supplier: 'Coal International' },
                    quality: { gcv: 6750, ash: 10.5, sulfur: 0.6, moisture: 8 },
                    laycan: {
                        start: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000),
                        end: new Date(now.getTime() + 9 * 24 * 60 * 60 * 1000)
                    },
                    eta: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
                    status: 'in-transit',
                    vesselType: 'Supramax',
                    costs: { oceanFreight: 17 },
                    charterRate: 10500
                }
            ];

            await Vessel.insertMany(newVessels);
            console.log(`✅ Created ${newVessels.length} vessels (250,000 MT total)\n`);
        }

        if (totalDemand === 0 || Math.abs(totalCargo - totalDemand) > 1000) {
            console.log('❌ Plant demands incorrect. Fixing...\n');
            needsFix = true;

            const targetCargo = 250000;
            const demandPerPlant = Math.floor(targetCargo / plants.length);
            const remainder = targetCargo - (demandPerPlant * plants.length);

            const portIds = ports.map(p => p._id.toString());

            for (let i = 0; i < plants.length; i++) {
                const plant = plants[i];
                const demand = i === 0 ? demandPerPlant + remainder : demandPerPlant;

                const distanceFromPorts = {};
                portIds.forEach((portId, idx) => {
                    distanceFromPorts[portId] = 300 + (idx * 50) + (i * 30);
                });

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

                console.log(`   ✅ ${plant.code}: ${demand.toLocaleString()} MT`);
            }
            console.log('');
        }

        // Update ports if needed
        if (ports.length > 0) {
            for (const port of ports) {
                await Port.updateOne(
                    { _id: port._id },
                    {
                        $set: {
                            'capacity.coal': 200000,
                            'capacity.limestone': 80000,
                            'dischargingRate.coal': 5500,
                            'dischargingRate.limestone': 3500,
                            'currentStatus.railRakesAvailable': 20,
                            'currentStatus.occupancy': 30,
                            'currentStatus.congestion': 20,
                            'currentStatus.avgWaitTime': 8
                        }
                    }
                );
            }
            console.log(`✅ Updated ${ports.length} ports with sufficient capacity\n`);
        }

        // STEP 3: Verify fix
        console.log('═══════════════════════════════════════════════════════');
        console.log('📊 STEP 2: Verifying fix...\n');

        const updatedVessels = await Vessel.find({
            status: { $in: ['in-transit', 'arrived', 'scheduled'] }
        });
        const updatedOptVessels = updatedVessels.filter(v => v.vesselCode?.startsWith('OPT-'));
        const updatedTotalCargo = updatedOptVessels.reduce((sum, v) => sum + (v.cargo?.quantity || 0), 0);

        const updatedPlants = await Plant.find({ isActive: true });
        const updatedTotalDemand = updatedPlants.reduce((sum, p) => sum + (p.minStock || 0), 0);

        console.log(`   Vessels: ${updatedOptVessels.length}`);
        console.log(`   Total Cargo: ${updatedTotalCargo.toLocaleString()} MT`);
        console.log(`   Plants: ${updatedPlants.length}`);
        console.log(`   Total Demand: ${updatedTotalDemand.toLocaleString()} MT`);
        console.log(`   Balance: ${updatedTotalCargo === updatedTotalDemand ? '✅ PERFECT' : '⚠️ ' + Math.abs(updatedTotalCargo - updatedTotalDemand) + ' MT difference'}\n`);

        // STEP 4: Test optimization
        console.log('═══════════════════════════════════════════════════════');
        console.log('🧪 STEP 3: Testing optimization service...\n');

        try {
            const healthCheck = await axios.get('http://localhost:5001/health', { timeout: 5000 });
            console.log(`   ✅ Optimization service is running (${healthCheck.data.status})\n`);

            console.log('   Preparing optimization data...');

            // Prepare data for optimization
            const optimizationData = {
                vessels: {},
                ports: {},
                plants: {},
                rakeCapacity: {},
                options: { timeLimit: 60, requireOptimal: false }
            };

            updatedOptVessels.forEach(v => {
                optimizationData.vessels[v._id] = {
                    name: v.vesselName,
                    vesselId: v.vesselCode,
                    cargoQuantity: v.cargo?.quantity || 50000,
                    cargoType: v.cargo?.type || 'coking-coal',
                    maxPorts: 2,
                    allowedPorts: ports.map(p => p._id.toString()),
                    quality: v.quality || { gcv: 6500, ash: 12, sulfur: 0.8 },
                    oceanFreight: v.costs?.oceanFreight || 15,
                    vesselType: v.vesselType || 'Panamax',
                    eta: v.eta
                };
            });

            ports.forEach(p => {
                optimizationData.ports[p._id] = {
                    name: p.name,
                    code: p.code,
                    capacity: { coal: 200000, limestone: 80000 },
                    berths: p.berths || { coal: 3, limestone: 2 },
                    dischargingRate: { coal: 5500, limestone: 3500 },
                    charges: {
                        portCharges: 80,
                        unloadingCost: 120,
                        storageCost: 5,
                        demurrageRate: 18000,
                        wharfageCharges: 10
                    },
                    currentStatus: {
                        occupancy: 30,
                        congestion: 20,
                        avgWaitTime: 8,
                        vesselsAtPort: 2,
                        railRakesAvailable: 20
                    }
                };
            });

            updatedPlants.forEach(pl => {
                optimizationData.plants[pl._id] = {
                    name: pl.name,
                    code: pl.code,
                    demand: pl.minStock || 50000,
                    minStock: pl.minStock,
                    maxStock: pl.maxStock,
                    currentStock: pl.currentStock,
                    dailyConsumption: 3000,
                    qualityRequirements: {
                        minGCV: 6400,
                        maxAsh: 19,
                        maxSulfur: 0.85
                    },
                    distanceFromPorts: pl.distanceFromPorts || {}
                };
            });

            ports.forEach(port => {
                updatedPlants.forEach(plant => {
                    const key = `${port._id},${plant._id}`;
                    optimizationData.rakeCapacity[key] = 80000;
                });
            });

            console.log('   Running optimization (this may take 30-60 seconds)...\n');

            const startTime = Date.now();
            const response = await axios.post(
                'http://localhost:5001/api/optimize',
                optimizationData,
                { timeout: 120000 }
            );
            const duration = ((Date.now() - startTime) / 1000).toFixed(2);

            if (response.data.success) {
                const solution = response.data.data;
                console.log('   ✅ OPTIMIZATION SUCCESSFUL!\n');
                console.log('   Results:');
                console.log(`      Status: ${solution.status}`);
                console.log(`      Total Cost: ₹${solution.objectiveCost?.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
                console.log(`      Solve Time: ${duration}s`);
                console.log(`      Flows: ${solution.flows?.length || 0}`);
                console.log(`      Vessels Used: ${solution.summary?.vesselsUsed || 0} of ${solution.summary?.totalVessels || 0}\n`);
            } else {
                console.log(`   ❌ Optimization failed: ${response.data.error}\n`);
            }

        } catch (error) {
            if (error.code === 'ECONNREFUSED') {
                console.log('   ⚠️  Optimization service not running on port 5001');
                console.log('   Start it with: cd optimization-service && python app.py\n');
            } else if (error.response) {
                console.log(`   ❌ Optimization failed: ${error.response.data?.error || error.message}\n`);
            } else {
                console.log(`   ❌ Error: ${error.message}\n`);
            }
        }

        console.log('═══════════════════════════════════════════════════════');
        console.log('✅ COMPLETE FIX AND TEST FINISHED');
        console.log('═══════════════════════════════════════════════════════\n');

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error);
        console.error(error.stack);
        process.exit(1);
    }
}

completeFixAndTest();
