/**
 * Seed script to add optimization-friendly data to MongoDB
 * Run with: node scripts/seed-optimization-data.js
 */

require('dotenv').config({ path: './server/.env' });
const mongoose = require('mongoose');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('MongoDB connection error:', err));

// Define schemas
const vesselSchema = new mongoose.Schema({
    vesselId: String,
    name: String,
    status: String,
    cargoQuantity: Number,
    cargoType: String,
    maxPorts: Number,
    allowedPorts: [String],
    quality: {
        gcv: Number,
        ash: Number,
        sulfur: Number
    },
    oceanFreight: Number,
    eta: Date
});

const portSchema = new mongoose.Schema({
    code: String,
    name: String,
    isActive: Boolean,
    capacity: {
        coal: Number,
        limestone: Number
    },
    berths: Number,
    dischargingRate: {
        coal: Number,
        limestone: Number
    },
    charges: {
        portCharges: Number,
        demurrageRate: Number,
        storageCharges: Number
    },
    currentStatus: {
        occupancy: Number,
        congestion: Number,
        avgWaitTime: Number,
        vesselsAtPort: Number,
        railRakesAvailable: Number
    }
});

const plantSchema = new mongoose.Schema({
    code: String,
    name: String,
    isActive: Boolean,
    minStock: Number,
    maxStock: Number,
    currentStock: Number,
    dailyConsumption: Number,
    qualityRequirements: {
        minGCV: Number,
        maxAsh: Number,
        maxSulfur: Number
    },
    distanceFromPorts: mongoose.Schema.Types.Mixed
});

const Vessel = mongoose.model('Vessel', vesselSchema);
const Port = mongoose.model('Port', portSchema);
const Plant = mongoose.model('Plant', plantSchema);

async function seedData() {
    try {
        console.log('\n🌱 Starting data seeding...\n');

        // Clear existing data
        await Vessel.deleteMany({ vesselId: { $regex: /^TEST-/ } });
        await Port.deleteMany({ code: { $regex: /^TEST-/ } });
        await Plant.deleteMany({ code: { $regex: /^TEST-/ } });

        // Get existing ports for reference
        const existingPorts = await Port.find({ isActive: true }).limit(4);
        const portIds = existingPorts.map(p => p._id.toString());

        console.log(`Found ${existingPorts.length} existing ports`);

        // Add 5 vessels with total cargo = 250,000 MT
        const vessels = [
            {
                vesselId: 'TEST-V001',
                name: 'MV Coal Express',
                status: 'sailing',
                cargoQuantity: 60000,
                cargoType: 'Coking Coal',
                maxPorts: 2,
                allowedPorts: portIds,
                quality: { gcv: 6800, ash: 10, sulfur: 0.6 },
                oceanFreight: 25,
                eta: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
            },
            {
                vesselId: 'TEST-V002',
                name: 'MV Steel Carrier',
                status: 'sailing',
                cargoQuantity: 55000,
                cargoType: 'Coking Coal',
                maxPorts: 2,
                allowedPorts: portIds,
                quality: { gcv: 6500, ash: 12, sulfur: 0.7 },
                oceanFreight: 22,
                eta: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
            },
            {
                vesselId: 'TEST-V003',
                name: 'MV Ocean Freight',
                status: 'sailing',
                cargoQuantity: 50000,
                cargoType: 'Coking Coal',
                maxPorts: 2,
                allowedPorts: portIds,
                quality: { gcv: 7000, ash: 9, sulfur: 0.5 },
                oceanFreight: 28,
                eta: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000)
            },
            {
                vesselId: 'TEST-V004',
                name: 'MV Bulk Master',
                status: 'sailing',
                cargoQuantity: 45000,
                cargoType: 'Coking Coal',
                maxPorts: 2,
                allowedPorts: portIds,
                quality: { gcv: 6600, ash: 11, sulfur: 0.65 },
                oceanFreight: 24,
                eta: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000)
            },
            {
                vesselId: 'TEST-V005',
                name: 'MV Cargo King',
                status: 'sailing',
                cargoQuantity: 40000,
                cargoType: 'Coking Coal',
                maxPorts: 2,
                allowedPorts: portIds,
                quality: { gcv: 6700, ash: 10.5, sulfur: 0.6 },
                oceanFreight: 23,
                eta: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            }
        ];

        const insertedVessels = await Vessel.insertMany(vessels);
        console.log(`✅ Added ${insertedVessels.length} vessels (Total cargo: 250,000 MT)`);

        // Update existing plants to have reasonable demands
        const existingPlants = await Plant.find({ isActive: true }).limit(5);

        if (existingPlants.length > 0) {
            const demands = [60000, 55000, 50000, 45000, 40000]; // Total = 250,000 MT

            for (let i = 0; i < existingPlants.length; i++) {
                const plant = existingPlants[i];
                await Plant.updateOne(
                    { _id: plant._id },
                    {
                        $set: {
                            minStock: demands[i] || 50000,
                            maxStock: (demands[i] || 50000) * 2,
                            dailyConsumption: 3000,
                            qualityRequirements: {
                                minGCV: 6500,
                                maxAsh: 18,
                                maxSulfur: 0.8
                            },
                            distanceFromPorts: portIds.reduce((acc, portId, idx) => {
                                acc[portId] = 300 + (idx * 100); // 300-600 km
                                return acc;
                            }, {})
                        }
                    }
                );
            }
            console.log(`✅ Updated ${existingPlants.length} plants with balanced demands`);
        }

        // Update existing ports to have sufficient capacity
        for (const port of existingPorts) {
            await Port.updateOne(
                { _id: port._id },
                {
                    $set: {
                        capacity: {
                            coal: 150000,
                            limestone: 50000
                        },
                        dischargingRate: {
                            coal: 5000,
                            limestone: 3000
                        },
                        currentStatus: {
                            occupancy: 40,
                            congestion: 2,
                            avgWaitTime: 12,
                            vesselsAtPort: 2,
                            railRakesAvailable: 15
                        }
                    }
                }
            );
        }
        console.log(`✅ Updated ${existingPorts.length} ports with sufficient capacity`);

        console.log('\n✨ Data seeding completed successfully!\n');
        console.log('Summary:');
        console.log(`- Vessels: 5 (250,000 MT total cargo)`);
        console.log(`- Plants: ${existingPlants.length} (250,000 MT total demand)`);
        console.log(`- Ports: ${existingPorts.length} (150,000 MT capacity each)`);
        console.log('\n🚀 You can now run optimization!\n');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding data:', error);
        process.exit(1);
    }
}

seedData();
