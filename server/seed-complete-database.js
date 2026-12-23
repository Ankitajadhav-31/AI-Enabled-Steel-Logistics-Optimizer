/**
 * COMPLETE DATABASE SEED - All Parameters
 * Seeds: Vessels, Ports, Plants, Users, and all optimization data
 * Run with: node seed-complete-database.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function seedCompleteDatabase() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('\n✅ Connected to MongoDB\n');
        console.log('╔═══════════════════════════════════════════════════════╗');
        console.log('║        COMPLETE DATABASE SEED - ALL PARAMETERS        ║');
        console.log('╚═══════════════════════════════════════════════════════╝\n');

        const Vessel = require('./src/models/Vessel');
        const Port = require('./src/models/Port');
        const Plant = require('./src/models/Plant');
        const User = require('./src/models/User');

        // ═══════════════════════════════════════════════════════
        // STEP 1: CLEAR EXISTING DATA
        // ═══════════════════════════════════════════════════════
        console.log('STEP 1: Clearing existing data...\n');

        await Vessel.deleteMany({});
        await Port.deleteMany({});
        await Plant.deleteMany({});
        // Don't delete users - keep existing ones

        console.log('   ✅ Cleared vessels, ports, and plants\n');

        // ═══════════════════════════════════════════════════════
        // STEP 2: SEED PORTS (9 Major Indian Ports)
        // ═══════════════════════════════════════════════════════
        console.log('STEP 2: Seeding ports...\n');

        const ports = [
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
                name: 'Visakhapatnam Port',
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
            },
            {
                name: 'Chennai Port',
                code: 'CHENNAI',
                location: {
                    state: 'Tamil Nadu',
                    coordinates: { latitude: 13.0827, longitude: 80.2707 }
                },
                capacity: { coal: 160000, limestone: 65000 },
                berths: { coal: 2, limestone: 2, available: 2 },
                dischargingRate: { coal: 5000, limestone: 3200 },
                charges: {
                    portCharges: 85,
                    unloadingCost: 125,
                    storageCost: 5.5,
                    demurrageRate: 19000,
                    wharfageCharges: 11,
                    documentationFees: 5500
                },
                oceanFreightDifferential: {
                    baseRate: 17,
                    vesselTypeMultiplier: { Panamax: 1.0, Capesize: 0.85, Supramax: 1.1, Handymax: 1.15 },
                    fuelCostFactor: 1.08,
                    portAccessibility: 'moderate'
                },
                railConnectivity: 'good',
                currentStatus: {
                    occupancy: 35,
                    congestion: 25,
                    avgWaitTime: 10,
                    vesselsAtPort: 2,
                    railRakesAvailable: 15
                },
                isActive: true
            },
            {
                name: 'Kandla Port',
                code: 'KANDLA',
                location: {
                    state: 'Gujarat',
                    coordinates: { latitude: 23.0333, longitude: 70.2167 }
                },
                capacity: { coal: 140000, limestone: 55000 },
                berths: { coal: 2, limestone: 1, available: 1 },
                dischargingRate: { coal: 4800, limestone: 3100 },
                charges: {
                    portCharges: 78,
                    unloadingCost: 118,
                    storageCost: 4.8,
                    demurrageRate: 17500,
                    wharfageCharges: 9.5,
                    documentationFees: 4800
                },
                oceanFreightDifferential: {
                    baseRate: 18,
                    vesselTypeMultiplier: { Panamax: 1.0, Capesize: 0.85, Supramax: 1.1, Handymax: 1.15 },
                    fuelCostFactor: 1.12,
                    portAccessibility: 'moderate'
                },
                railConnectivity: 'good',
                currentStatus: {
                    occupancy: 32,
                    congestion: 22,
                    avgWaitTime: 9,
                    vesselsAtPort: 1,
                    railRakesAvailable: 14
                },
                isActive: true
            }
        ];

        const insertedPorts = await Port.insertMany(ports);
        console.log(`   ✅ Created ${insertedPorts.length} ports\n`);

        const portIds = insertedPorts.map(p => p._id.toString());

        // ═══════════════════════════════════════════════════════
        // STEP 3: SEED PLANTS (9 Major Steel Plants)
        // ═══════════════════════════════════════════════════════
        console.log('STEP 3: Seeding plants...\n');

        const plantData = [
            { name: 'Jamshedpur Steel Plant', code: 'JSP', state: 'Jharkhand', city: 'Jamshedpur', lat: 22.8046, lon: 86.2029 },
            { name: 'Rourkela Steel Plant', code: 'RSP', state: 'Odisha', city: 'Rourkela', lat: 22.2604, lon: 84.8536 },
            { name: 'Bhilai Steel Plant', code: 'BSP', state: 'Chhattisgarh', city: 'Bhilai', lat: 21.2167, lon: 81.3833 },
            { name: 'Bokaro Steel Plant', code: 'BOKARO', state: 'Jharkhand', city: 'Bokaro', lat: 23.6693, lon: 86.1511 },
            { name: 'Durgapur Steel Plant', code: 'DSP', state: 'West Bengal', city: 'Durgapur', lat: 23.5204, lon: 87.3119 },
            { name: 'SAIL Burnpur', code: 'BURNPUR', state: 'West Bengal', city: 'Burnpur', lat: 23.5333, lon: 86.9667 },
            { name: 'Visvesvaraya Iron & Steel', code: 'VISL', state: 'Karnataka', city: 'Bhadravati', lat: 13.8333, lon: 75.7000 },
            { name: 'Salem Steel Plant', code: 'SSP', state: 'Tamil Nadu', city: 'Salem', lat: 11.6643, lon: 78.1460 },
            { name: 'Alloy Steel Plant', code: 'ASP', state: 'West Bengal', city: 'Durgapur', lat: 23.5500, lon: 87.3200 }
        ];

        const plants = [];
        const totalCargo = 250000; // MT
        const demandPerPlant = Math.floor(totalCargo / plantData.length);
        const remainder = totalCargo - (demandPerPlant * plantData.length);

        for (let i = 0; i < plantData.length; i++) {
            const pd = plantData[i];
            const demand = i === 0 ? demandPerPlant + remainder : demandPerPlant;

            // Create distance mapping for all ports
            const distanceFromPorts = {};
            portIds.forEach((portId, idx) => {
                distanceFromPorts[portId] = 300 + (idx * 50) + (i * 30);
            });

            plants.push({
                name: pd.name,
                code: pd.code,
                location: {
                    state: pd.state,
                    city: pd.city,
                    coordinates: { latitude: pd.lat, longitude: pd.lon }
                },
                capacity: {
                    steelProduction: 4.0 + (i * 0.2),
                    coalStorage: 150000,
                    limestoneStorage: 50000
                },
                currentStock: {
                    coal: { quantity: 30000, lastUpdated: new Date(), daysOfStock: 10 },
                    limestone: { quantity: 15000, lastUpdated: new Date(), daysOfStock: 15 }
                },
                consumption: {
                    coal: 3000,
                    limestone: 1000
                },
                production: {
                    target: 4.0,
                    current: 3.8,
                    efficiency: 95
                },
                qualityRequirements: {
                    coal: {
                        minGCV: 6300,
                        maxAsh: 20,
                        maxSulfur: 0.9
                    },
                    limestone: {
                        minCaCO3: 88,
                        maxSiO2: 4,
                        maxMgO: 3
                    }
                },
                thresholds: {
                    minCoalStock: demand,
                    minLimestoneStock: 15000,
                    criticalLevel: 20
                },
                minStock: demand,
                maxStock: demand * 2.5,
                dailyConsumption: 3000,
                distanceFromPorts: distanceFromPorts,
                status: 'operational',
                isActive: true
            });
        }

        const insertedPlants = await Plant.insertMany(plants);
        console.log(`   ✅ Created ${insertedPlants.length} plants\n`);

        const totalDemand = plants.reduce((sum, p) => sum + p.minStock, 0);
        console.log(`   📊 Total Demand: ${totalDemand.toLocaleString()} MT\n`);

        // ═══════════════════════════════════════════════════════
        // STEP 4: SEED VESSELS (5 Vessels, 250,000 MT Total)
        // ═══════════════════════════════════════════════════════
        console.log('STEP 4: Seeding vessels...\n');

        const now = new Date();
        const vessels = [
            {
                vesselName: 'MV Coal Express',
                vesselCode: 'OPT-V001',
                imo: 'IMO9100001',
                cargo: {
                    type: 'coking-coal',
                    quantity: 60000,
                    origin: 'Australia',
                    supplier: 'Coal International Ltd'
                },
                quality: {
                    gcv: 6800,
                    ash: 10,
                    sulfur: 0.6,
                    moisture: 8
                },
                laycan: {
                    start: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                currentLocation: {
                    latitude: 15.5,
                    longitude: 80.5,
                    lastUpdated: new Date()
                },
                vesselType: 'Panamax',
                costs: {
                    oceanFreight: 15,
                    portCharges: 0,
                    demurrage: 0,
                    railFreight: 0,
                    totalCost: 0
                },
                charterRate: 12000,
                isActive: true
            },
            {
                vesselName: 'MV Steel Carrier',
                vesselCode: 'OPT-V002',
                imo: 'IMO9100002',
                cargo: {
                    type: 'coking-coal',
                    quantity: 55000,
                    origin: 'Australia',
                    supplier: 'Coal International Ltd'
                },
                quality: {
                    gcv: 6600,
                    ash: 12,
                    sulfur: 0.7,
                    moisture: 9
                },
                laycan: {
                    start: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                currentLocation: {
                    latitude: 16.0,
                    longitude: 81.0,
                    lastUpdated: new Date()
                },
                vesselType: 'Panamax',
                costs: {
                    oceanFreight: 16,
                    portCharges: 0,
                    demurrage: 0,
                    railFreight: 0,
                    totalCost: 0
                },
                charterRate: 11500,
                isActive: true
            },
            {
                vesselName: 'MV Ocean Freight',
                vesselCode: 'OPT-V003',
                imo: 'IMO9100003',
                cargo: {
                    type: 'coking-coal',
                    quantity: 50000,
                    origin: 'Australia',
                    supplier: 'Coal International Ltd'
                },
                quality: {
                    gcv: 7000,
                    ash: 9,
                    sulfur: 0.5,
                    moisture: 7
                },
                laycan: {
                    start: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                currentLocation: {
                    latitude: 14.5,
                    longitude: 79.5,
                    lastUpdated: new Date()
                },
                vesselType: 'Capesize',
                costs: {
                    oceanFreight: 14,
                    portCharges: 0,
                    demurrage: 0,
                    railFreight: 0,
                    totalCost: 0
                },
                charterRate: 15000,
                isActive: true
            },
            {
                vesselName: 'MV Bulk Master',
                vesselCode: 'OPT-V004',
                imo: 'IMO9100004',
                cargo: {
                    type: 'coking-coal',
                    quantity: 45000,
                    origin: 'Australia',
                    supplier: 'Coal International Ltd'
                },
                quality: {
                    gcv: 6700,
                    ash: 11,
                    sulfur: 0.65,
                    moisture: 8.5
                },
                laycan: {
                    start: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                currentLocation: {
                    latitude: 17.0,
                    longitude: 82.0,
                    lastUpdated: new Date()
                },
                vesselType: 'Panamax',
                costs: {
                    oceanFreight: 15.5,
                    portCharges: 0,
                    demurrage: 0,
                    railFreight: 0,
                    totalCost: 0
                },
                charterRate: 11800,
                isActive: true
            },
            {
                vesselName: 'MV Cargo King',
                vesselCode: 'OPT-V005',
                imo: 'IMO9100005',
                cargo: {
                    type: 'coking-coal',
                    quantity: 40000,
                    origin: 'Australia',
                    supplier: 'Coal International Ltd'
                },
                quality: {
                    gcv: 6750,
                    ash: 10.5,
                    sulfur: 0.6,
                    moisture: 8
                },
                laycan: {
                    start: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 9 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                currentLocation: {
                    latitude: 18.0,
                    longitude: 83.5,
                    lastUpdated: new Date()
                },
                vesselType: 'Supramax',
                costs: {
                    oceanFreight: 17,
                    portCharges: 0,
                    demurrage: 0,
                    railFreight: 0,
                    totalCost: 0
                },
                charterRate: 10500,
                isActive: true
            }
        ];

        const insertedVessels = await Vessel.insertMany(vessels);
        const totalVesselCargo = vessels.reduce((sum, v) => sum + v.cargo.quantity, 0);
        console.log(`   ✅ Created ${insertedVessels.length} vessels\n`);
        console.log(`   📦 Total Cargo: ${totalVesselCargo.toLocaleString()} MT\n`);

        // ═══════════════════════════════════════════════════════
        // STEP 5: CREATE DEFAULT ADMIN USER (if not exists)
        // ═══════════════════════════════════════════════════════
        console.log('STEP 5: Checking admin user...\n');

        const existingAdmin = await User.findOne({ email: 'admin@steellogistics.com' });

        if (!existingAdmin) {
            const hashedPassword = await bcrypt.hash('admin123', 10);

            await User.create({
                firstName: 'System',
                lastName: 'Administrator',
                email: 'admin@steellogistics.com',
                password: hashedPassword,
                role: 'super-admin',
                isActive: true
            });

            console.log('   ✅ Created admin user');
            console.log('   📧 Email: admin@steellogistics.com');
            console.log('   🔑 Password: admin123\n');
        } else {
            console.log('   ℹ️  Admin user already exists\n');
        }

        // ═══════════════════════════════════════════════════════
        // STEP 6: VERIFICATION
        // ═══════════════════════════════════════════════════════
        console.log('═══════════════════════════════════════════════════════');
        console.log('STEP 6: Verification\n');

        console.log(`✅ Supply-Demand Balance:`);
        console.log(`   Supply: ${totalVesselCargo.toLocaleString()} MT`);
        console.log(`   Demand: ${totalDemand.toLocaleString()} MT`);
        console.log(`   Status: ${totalVesselCargo === totalDemand ? '✅ PERFECT MATCH' : '⚠️ MISMATCH'}\n`);

        console.log(`✅ Data Summary:`);
        console.log(`   Vessels: ${insertedVessels.length}`);
        console.log(`   Ports: ${insertedPorts.length}`);
        console.log(`   Plants: ${insertedPlants.length}`);
        console.log(`   Rail Routes: ${insertedPorts.length * insertedPlants.length}\n`);

        console.log('═══════════════════════════════════════════════════════');
        console.log('✅ DATABASE SEEDING COMPLETE!');
        console.log('═══════════════════════════════════════════════════════\n');

        console.log('🚀 Your system is ready for optimization!\n');
        console.log('Next steps:');
        console.log('   1. Restart backend server (if running)');
        console.log('   2. Restart optimization service');
        console.log('   3. Login with admin@steellogistics.com / admin123');
        console.log('   4. Run optimization from the UI\n');

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

seedCompleteDatabase();
