/**
 * Seed script to add optimization-friendly data to MongoDB
 * Run with: node seed-optimization-data.js
 */

require('dotenv').config();
const mongoose = require('mongoose');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('MongoDB connection error:', err));

// Import models
const Vessel = require('./src/models/Vessel');
const Port = require('./src/models/Port');
const Plant = require('./src/models/Plant');

async function seedData() {
    try {
        console.log('\n🌱 Starting data seeding...\n');

        // Get existing ports for reference
        const existingPorts = await Port.find({ isActive: true }).limit(4);
        const portIds = existingPorts.map(p => p._id.toString());

        console.log(`Found ${existingPorts.length} existing ports`);

        if (portIds.length === 0) {
            console.log('❌ No ports found. Please add ports first.');
            process.exit(1);
        }

        // Clear existing test vessels
        await Vessel.deleteMany({ vesselCode: { $regex: /^TEST-/ } });

        // Add 5 vessels with total cargo = 250,000 MT
        const now = new Date();
        const vessels = [
            {
                vesselName: 'MV Coal Express',
                vesselCode: 'TEST-V001',
                imo: 'IMO9000001',
                cargo: {
                    type: 'coking-coal',
                    quantity: 60000,
                    origin: 'Australia',
                    supplier: 'Coal Corp'
                },
                quality: { gcv: 6800, ash: 10, sulfur: 0.6 },
                laycan: {
                    start: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                costs: { oceanFreight: 25 }
            },
            {
                vesselName: 'MV Steel Carrier',
                vesselCode: 'TEST-V002',
                imo: 'IMO9000002',
                cargo: {
                    type: 'coking-coal',
                    quantity: 55000,
                    origin: 'Australia',
                    supplier: 'Coal Corp'
                },
                quality: { gcv: 6500, ash: 12, sulfur: 0.7 },
                laycan: {
                    start: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                costs: { oceanFreight: 22 }
            },
            {
                vesselName: 'MV Ocean Freight',
                vesselCode: 'TEST-V003',
                imo: 'IMO9000003',
                cargo: {
                    type: 'coking-coal',
                    quantity: 50000,
                    origin: 'Australia',
                    supplier: 'Coal Corp'
                },
                quality: { gcv: 7000, ash: 9, sulfur: 0.5 },
                laycan: {
                    start: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                costs: { oceanFreight: 28 }
            },
            {
                vesselName: 'MV Bulk Master',
                vesselCode: 'TEST-V004',
                imo: 'IMO9000004',
                cargo: {
                    type: 'coking-coal',
                    quantity: 45000,
                    origin: 'Australia',
                    supplier: 'Coal Corp'
                },
                quality: { gcv: 6600, ash: 11, sulfur: 0.65 },
                laycan: {
                    start: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                costs: { oceanFreight: 24 }
            },
            {
                vesselName: 'MV Cargo King',
                vesselCode: 'TEST-V005',
                imo: 'IMO9000005',
                cargo: {
                    type: 'coking-coal',
                    quantity: 40000,
                    origin: 'Australia',
                    supplier: 'Coal Corp'
                },
                quality: { gcv: 6700, ash: 10.5, sulfur: 0.6 },
                laycan: {
                    start: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000),
                    end: new Date(now.getTime() + 9 * 24 * 60 * 60 * 1000)
                },
                eta: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
                status: 'in-transit',
                costs: { oceanFreight: 23 }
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
