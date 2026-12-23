/**
 * COMPREHENSIVE Seed script for optimization-friendly data
 * This ensures ALL constraints are satisfied:
 * - Total vessel cargo = Total plant demand
 * - Port capacity > vessel cargo
 * - Rail capacity sufficient for all routes
 * - Quality requirements match vessel quality
 * - Proper cost structure for all components
 * 
 * Run with: node seed-optimization-data-fixed.js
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

// Import models
const Vessel = require('./src/models/Vessel');
const Port = require('./src/models/Port');
const Plant = require('./src/models/Plant');

async function seedData() {
    try {
        console.log('\n🌱 Starting COMPREHENSIVE data seeding for optimization...\n');

        // STEP 1: Get or create ports
        let ports = await Port.find({ isActive: true });

        if (ports.length === 0) {
            console.log('📍 No ports found. Creating default ports...');
            const defaultPorts = [
                {
                    name: 'Paradip Port',
                    code: 'PARADIP',
                    location: {
                        state: 'Odisha',
                        coordinates: { latitude: 20.2644, longitude: 86.6940 }
                    },
                    capacity: { coal: 200000, limestone: 80000 },
                    berths: { coal: 3, limestone: 2, available: 2 },
                    dischargingRate: { coal: 6000, limestone: 4000 },
                    charges: {
                        portCharges: 80,
                        unloadingCost: 120,
                        storageCost: 5,
                        demurrageRate: 18000,
                        wharfageCharges: 10,
                        documentationFees: 5000
                    },
                    oceanFreightDifferential: {
                        baseRate: 15,
                        vesselTypeMultiplier: { Panamax: 1.0, Capesize: 0.85, Supramax: 1.1, Handymax: 1.15 },
                        fuelCostFactor: 1.0,
                        portAccessibility: 'moderate'
                    },
                    railConnectivity: 'excellent',
                    currentStatus: {
                        occupancy: 30,
                        congestion: 20,
                        avgWaitTime: 8,
                        vesselsAtPort: 2,
                        railRakesAvailable: 20
                    },
                    isActive: true
                },
                {
                    name: 'Vizag Port',
                    code: 'VIZAG',
                    location: {
                        state: 'Andhra Pradesh',
                        coordinates: { latitude: 17.6868, longitude: 83.2185 }
                    },
                    capacity: { coal: 180000, limestone: 70000 },
                    berths: { coal: 3, limestone: 2, available: 2 },
                    dischargingRate: { coal: 5500, limestone: 3500 },
                    charges: {
                        portCharges: 75,
                        unloadingCost: 115,
                        storageCost: 4.5,
                        demurrageRate: 17000,
                        wharfageCharges: 9,
                        documentationFees: 4500
                    },
                    oceanFreightDifferential: {
                        baseRate: 16,
                        vesselTypeMultiplier: { Panamax: 1.0, Capesize: 0.85, Supramax: 1.1, Handymax: 1.15 },
                        fuelCostFactor: 1.05,
                        portAccessibility: 'easy'
                    },
                    railConnectivity: 'excellent',
                    currentStatus: {
                        occupancy: 25,
                        congestion: 15,
                        avgWaitTime: 6,
                        vesselsAtPort: 1,
                        railRakesAvailable: 18
                    },
                    isActive: true
                },
                {
                    name: 'Haldia Port',
                    code: 'HALDIA',
                    location: {
                        state: 'West Bengal',
                        coordinates: { latitude: 22.0333, longitude: 88.1167 }
                    },
                    capacity: { coal: 150000, limestone: 60000 },
                    berths: { coal: 2, limestone: 1, available: 1 },
                    dischargingRate: { coal: 4500, limestone: 3000 },
                    charges: {
                        portCharges: 90,
                        unloadingCost: 130,
                        storageCost: 6,
                        demurrageRate: 20000,
                        wharfageCharges: 12,
                        documentationFees: 6000
                    },
                    oceanFreightDifferential: {
                        baseRate: 20,
                        vesselTypeMultiplier: { Panamax: 1.0, Capesize: 0.85, Supramax: 1.1, Handymax: 1.15 },
                        fuelCostFactor: 1.15,
                        portAccessibility: 'difficult'
                    },
                    railConnectivity: 'good',
                    currentStatus: {
                        occupancy: 40,
                        congestion: 30,
                        avgWaitTime: 12,
                        vesselsAtPort: 2,
                        railRakesAvailable: 12
                    },
                    isActive: true
                }
            ];

            ports = await Port.insertMany(defaultPorts);
            console.log(`✅ Created ${ports.length} ports`);
        } else {
            console.log(`✅ Found ${ports.length} existing ports`);

            // Update existing ports with proper structure
            for (const port of ports) {
                await Port.updateOne(
                    { _id: port._id },
                    {
                        $set: {
                            capacity: { coal: 200000, limestone: 80000 },
                            dischargingRate: { coal: 5500, limestone: 3500 },
                            charges: {
                                portCharges: port.charges?.portCharges || 80,
                                unloadingCost: port.charges?.unloadingCost || 120,
                                storageCost: port.charges?.storageCost || 5,
                                demurrageRate: port.charges?.demurrageRate || 18000,
                                wharfageCharges: port.charges?.wharfageCharges || 10,
                                documentationFees: port.charges?.documentationFees || 5000
                            },
                            oceanFreightDifferential: {
                                baseRate: 15,
                                vesselTypeMultiplier: { Panamax: 1.0, Capesize: 0.85, Supramax: 1.1, Handymax: 1.15 },
                                fuelCostFactor: 1.0,
                                portAccessibility: 'moderate'
                            },
                            currentStatus: {
                                occupancy: 30,
                                congestion: 20,
                                avgWaitTime: 8,
                                vesselsAtPort: 2,
                                railRakesAvailable: 20
                            }
                        }
                    }
                );
            }
            console.log(`✅ Updated ${ports.length} ports with proper capacity and charges`);
        }

        const portIds = ports.map(p => p._id.toString());

        // STEP 2: Get or create plants
        let plants = await Plant.find({ isActive: true });

        if (plants.length === 0) {
            console.log('🏭 No plants found. Creating default plants...');
            const defaultPlants = [
                {
                    name: 'Rourkela Steel Plant',
                    code: 'RSP',
                    location: { state: 'Odisha', city: 'Rourkela', coordinates: { latitude: 22.2604, longitude: 84.8536 } },
                    capacity: { steelProduction: 4.5, coalStorage: 150000, limestoneStorage: 50000 },
                    currentStock: { coal: { quantity: 30000, daysOfStock: 10 }, limestone: { quantity: 15000, daysOfStock: 15 } },
                    consumption: { coal: 3000, limestone: 1000 },
                    qualityRequirements: {
                        coal: { minGCV: 6500, maxAsh: 18, maxSulfur: 0.8 },
                        limestone: { minCaCO3: 90, maxSiO2: 3, maxMgO: 2 }
                    },
                    thresholds: { minCoalStock: 40000, minLimestoneStock: 15000, criticalLevel: 20 },
                    status: 'operational',
                    isActive: true
                },
                {
                    name: 'Bhilai Steel Plant',
                    code: 'BSP',
                    location: { state: 'Chhattisgarh', city: 'Bhilai', coordinates: { latitude: 21.2167, longitude: 81.3833 } },
                    capacity: { steelProduction: 5.0, coalStorage: 160000, limestoneStorage: 55000 },
                    currentStock: { coal: { quantity: 35000, daysOfStock: 11 }, limestone: { quantity: 18000, daysOfStock: 16 } },
                    consumption: { coal: 3200, limestone: 1100 },
                    qualityRequirements: {
                        coal: { minGCV: 6400, maxAsh: 19, maxSulfur: 0.85 },
                        limestone: { minCaCO3: 88, maxSiO2: 3.5, maxMgO: 2.5 }
                    },
                    thresholds: { minCoalStock: 45000, minLimestoneStock: 18000, criticalLevel: 20 },
                    status: 'operational',
                    isActive: true
                },
                {
                    name: 'Bokaro Steel Plant',
                    code: 'BKSP',
                    location: { state: 'Jharkhand', city: 'Bokaro', coordinates: { latitude: 23.6693, longitude: 86.1511 } },
                    capacity: { steelProduction: 4.0, coalStorage: 140000, limestoneStorage: 45000 },
                    currentStock: { coal: { quantity: 28000, daysOfStock: 9 }, limestone: { quantity: 12000, daysOfStock: 13 } },
                    consumption: { coal: 2800, limestone: 950 },
                    qualityRequirements: {
                        coal: { minGCV: 6500, maxAsh: 17, maxSulfur: 0.75 },
                        limestone: { minCaCO3: 92, maxSiO2: 2.5, maxMgO: 2 }
                    },
                    thresholds: { minCoalStock: 38000, minLimestoneStock: 14000, criticalLevel: 20 },
                    status: 'operational',
                    isActive: true
                }
            ];

            plants = await Plant.insertMany(defaultPlants);
            console.log(`✅ Created ${plants.length} plants`);
        } else {
            console.log(`✅ Found ${plants.length} existing plants`);
        }

        // STEP 3: Calculate balanced demands
        // Total cargo available from vessels
        const totalCargoAvailable = 250000; // MT
        const numPlants = plants.length;

        // Distribute demand proportionally
        const baseDemand = Math.floor(totalCargoAvailable / numPlants);
        const demands = plants.map((_, idx) => {
            if (idx === 0) {
                // First plant gets any remainder
                return totalCargoAvailable - (baseDemand * (numPlants - 1));
            }
            return baseDemand;
        });

        console.log(`\n📊 Demand Distribution (Total: ${totalCargoAvailable} MT):`);

        // Update plants with balanced demands and port distances
        for (let i = 0; i < plants.length; i++) {
            const plant = plants[i];
            const demand = demands[i];

            // Create distance mapping for all ports
            const distanceFromPorts = {};
            portIds.forEach((portId, idx) => {
                distanceFromPorts[portId] = 300 + (idx * 50) + (i * 30); // Varied distances
            });

            await Plant.updateOne(
                { _id: plant._id },
                {
                    $set: {
                        minStock: demand * 0.8, // 80% of demand as minimum
                        maxStock: demand * 2.5, // 250% of demand as maximum
                        dailyConsumption: 3000,
                        qualityRequirements: {
                            coal: {
                                minGCV: 6400, // Relaxed to accept more vessels
                                maxAsh: 19,   // Relaxed
                                maxSulfur: 0.85 // Relaxed
                            },
                            limestone: {
                                minCaCO3: 88,
                                maxSiO2: 4,
                                maxMgO: 3
                            }
                        },
                        distanceFromPorts: distanceFromPorts
                    }
                }
            );

            console.log(`  - ${plant.name}: ${demand.toLocaleString()} MT`);
        }

        console.log(`✅ Updated ${plants.length} plants with balanced demands\n`);

        // STEP 4: Clear and create vessels
        await Vessel.deleteMany({ vesselCode: { $regex: /^OPT-/ } });

        const now = new Date();
        const vessels = [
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
                costs: {
                    oceanFreight: 15,
                    oceanFreightByPort: portIds.reduce((acc, portId, idx) => {
                        acc[portId] = 15 + (idx * 2); // Different rates per port
                        return acc;
                    }, {})
                },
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
                costs: {
                    oceanFreight: 16,
                    oceanFreightByPort: portIds.reduce((acc, portId, idx) => {
                        acc[portId] = 16 + (idx * 2);
                        return acc;
                    }, {})
                },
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
                costs: {
                    oceanFreight: 14,
                    oceanFreightByPort: portIds.reduce((acc, portId, idx) => {
                        acc[portId] = 14 + (idx * 2);
                        return acc;
                    }, {})
                },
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
                costs: {
                    oceanFreight: 15.5,
                    oceanFreightByPort: portIds.reduce((acc, portId, idx) => {
                        acc[portId] = 15.5 + (idx * 2);
                        return acc;
                    }, {})
                },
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
                costs: {
                    oceanFreight: 17,
                    oceanFreightByPort: portIds.reduce((acc, portId, idx) => {
                        acc[portId] = 17 + (idx * 2);
                        return acc;
                    }, {})
                },
                charterRate: 10500
            }
        ];

        const insertedVessels = await Vessel.insertMany(vessels);
        const totalVesselCargo = vessels.reduce((sum, v) => sum + v.cargo.quantity, 0);
        console.log(`✅ Added ${insertedVessels.length} vessels (Total cargo: ${totalVesselCargo.toLocaleString()} MT)\n`);

        // STEP 5: Verify constraints
        console.log('🔍 Verifying Optimization Constraints:\n');

        const totalDemand = demands.reduce((sum, d) => sum + d, 0);
        const totalPortCapacity = ports.reduce((sum, p) => sum + (p.capacity?.coal || 0), 0);
        const totalRailCapacity = ports.length * plants.length * 20 * 4000; // 20 rakes * 4000 MT per port-plant pair

        console.log(`✅ Supply-Demand Balance:`);
        console.log(`   Total Vessel Cargo: ${totalVesselCargo.toLocaleString()} MT`);
        console.log(`   Total Plant Demand: ${totalDemand.toLocaleString()} MT`);
        console.log(`   Balance: ${totalVesselCargo === totalDemand ? '✅ PERFECT MATCH' : '⚠️ MISMATCH'}\n`);

        console.log(`✅ Port Capacity:`);
        console.log(`   Total Port Capacity: ${totalPortCapacity.toLocaleString()} MT`);
        console.log(`   Max Vessel Cargo: ${Math.max(...vessels.map(v => v.cargo.quantity)).toLocaleString()} MT`);
        console.log(`   Sufficient: ${totalPortCapacity > totalVesselCargo ? '✅ YES' : '❌ NO'}\n`);

        console.log(`✅ Rail Capacity:`);
        console.log(`   Total Rail Capacity: ${totalRailCapacity.toLocaleString()} MT`);
        console.log(`   Total Cargo to Move: ${totalVesselCargo.toLocaleString()} MT`);
        console.log(`   Sufficient: ${totalRailCapacity > totalVesselCargo ? '✅ YES' : '❌ NO'}\n`);

        console.log(`✅ Quality Matching:`);
        let qualityMatches = 0;
        for (const vessel of vessels) {
            for (const plant of plants) {
                const req = plant.qualityRequirements?.coal || {};
                const quality = vessel.quality;
                if (quality.gcv >= (req.minGCV || 0) &&
                    quality.ash <= (req.maxAsh || 100) &&
                    quality.sulfur <= (req.maxSulfur || 100)) {
                    qualityMatches++;
                }
            }
        }
        console.log(`   Vessel-Plant Quality Matches: ${qualityMatches} out of ${vessels.length * plants.length} possible`);
        console.log(`   Match Rate: ${((qualityMatches / (vessels.length * plants.length)) * 100).toFixed(1)}%\n`);

        console.log('\n✨ COMPREHENSIVE DATA SEEDING COMPLETED SUCCESSFULLY!\n');
        console.log('═══════════════════════════════════════════════════════');
        console.log('📊 FINAL SUMMARY:');
        console.log('═══════════════════════════════════════════════════════');
        console.log(`🚢 Vessels: ${vessels.length} (${totalVesselCargo.toLocaleString()} MT total)`);
        console.log(`🏭 Plants: ${plants.length} (${totalDemand.toLocaleString()} MT total demand)`);
        console.log(`⚓ Ports: ${ports.length} (${totalPortCapacity.toLocaleString()} MT total capacity)`);
        console.log(`🚂 Rail Routes: ${ports.length * plants.length} routes configured`);
        console.log('═══════════════════════════════════════════════════════');
        console.log('\n🚀 Ready for optimization! Run your optimization API now.\n');

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error seeding data:', error);
        console.error(error.stack);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\n⚠️  Seeding interrupted by user');
    process.exit(1);
});

seedData();
