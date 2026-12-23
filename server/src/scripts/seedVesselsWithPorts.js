const mongoose = require('mongoose');
const Vessel = require('../models/Vessel');
const Port = require('../models/Port');
require('dotenv').config();

const seedVesselsWithPorts = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB');

    // Get ports first
    const ports = await Port.find({});
    if (ports.length === 0) {
      console.error('❌ No ports found. Run seedData.js first!');
      process.exit(1);
    }

    const portMap = {};
    ports.forEach(p => {
      portMap[p.code] = p._id;
    });

    console.log(`✓ Found ${ports.length} ports:`, Object.keys(portMap).join(', '));

    // Clear existing vessels
    await Vessel.deleteMany({});
    console.log('✓ Cleared existing vessels');

    // Sample vessels with discharge ports assigned
    const vessels = [
      {
        vesselName: 'MV Ocean Star',
        vesselCode: 'VSL-001',
        imo: 'IMO-9876543',
        cargo: {
          type: 'coking-coal',
          quantity: 45000,
          origin: 'Australia',
          supplier: 'ABC Mining Co.'
        },
        quality: {
          gcv: 6800,
          ash: 12,
          sulfur: 0.7,
          moisture: 8
        },
        laycan: {
          start: new Date('2024-12-10'),
          end: new Date('2024-12-20')
        },
        eta: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        status: 'in-transit',
        dischargePort: portMap['INPRD'] || 'INPRD',
        currentLocation: {
          latitude: 15.5,
          longitude: 80.2,
          lastUpdated: new Date()
        },
        portAssignments: [{
          port: portMap['INPRD'],
          quantity: 45000,
          sequence: 1,
          estimatedDischargeTime: 36,
          status: 'pending'
        }]
      },
      {
        vesselName: 'MV Pacific Wave',
        vesselCode: 'VSL-002',
        imo: 'IMO-9876544',
        cargo: {
          type: 'limestone',
          quantity: 38000,
          origin: 'South Africa',
          supplier: 'XYZ Minerals'
        },
        quality: {
          caco3: 95,
          mgo: 2.5,
          sio2: 1.8
        },
        laycan: {
          start: new Date('2024-12-12'),
          end: new Date('2024-12-22')
        },
        eta: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        status: 'in-transit',
        dischargePort: portMap['INVTZ'] || 'INVTZ',
        currentLocation: {
          latitude: 18.8,
          longitude: 75.5,
          lastUpdated: new Date()
        },
        portAssignments: [{
          port: portMap['INVTZ'],
          quantity: 38000,
          sequence: 1,
          estimatedDischargeTime: 30,
          status: 'pending'
        }]
      },
      {
        vesselName: 'MV Atlantic Pride',
        vesselCode: 'VSL-003',
        imo: 'IMO-9876545',
        cargo: {
          type: 'coking-coal',
          quantity: 42000,
          origin: 'Canada',
          supplier: 'Global Coal Ltd'
        },
        quality: {
          gcv: 7000,
          ash: 10,
          sulfur: 0.6,
          moisture: 7
        },
        laycan: {
          start: new Date('2024-12-15'),
          end: new Date('2024-12-25')
        },
        eta: new Date(),
        ata: new Date(),
        status: 'arrived',
        dischargePort: portMap['INPRD'] || 'INPRD',
        currentLocation: {
          latitude: 20.2644,
          longitude: 86.6947, // Paradip
          lastUpdated: new Date()
        },
        portAssignments: [{
          port: portMap['INPRD'],
          quantity: 42000,
          sequence: 1,
          estimatedDischargeTime: 34,
          status: 'in-progress'
        }]
      },
      {
        vesselName: 'MV Indian Carrier',
        vesselCode: 'VSL-004',
        imo: 'IMO-9876546',
        cargo: {
          type: 'coking-coal',
          quantity: 50000,
          origin: 'Indonesia',
          supplier: 'Indo Coal Corp'
        },
        quality: {
          gcv: 6500,
          ash: 15,
          sulfur: 0.8,
          moisture: 9
        },
        laycan: {
          start: new Date('2024-12-08'),
          end: new Date('2024-12-18')
        },
        eta: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        status: 'in-transit',
        dischargePort: portMap['INHAL'] || 'INHAL',
        currentLocation: {
          latitude: 16.5,
          longitude: 82.0,
          lastUpdated: new Date()
        },
        portAssignments: [{
          port: portMap['INHAL'],
          quantity: 50000,
          sequence: 1,
          estimatedDischargeTime: 40,
          status: 'pending'
        }]
      },
      {
        vesselName: 'MV Bay Explorer',
        vesselCode: 'VSL-005',
        imo: 'IMO-9876547',
        cargo: {
          type: 'limestone',
          quantity: 35000,
          origin: 'UAE',
          supplier: 'Gulf Minerals'
        },
        quality: {
          caco3: 92,
          mgo: 3.0,
          sio2: 2.2
        },
        laycan: {
          start: new Date('2024-12-20'),
          end: new Date('2024-12-30')
        },
        eta: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'scheduled',
        dischargePort: portMap['INVTZ'] || 'INVTZ',
        currentLocation: {
          latitude: 19.0,
          longitude: 78.0,
          lastUpdated: new Date()
        },
        portAssignments: [{
          port: portMap['INVTZ'],
          quantity: 35000,
          sequence: 1,
          estimatedDischargeTime: 28,
          status: 'pending'
        }]
      },
      {
        vesselName: 'MV Coastal Trader',
        vesselCode: 'VSL-006',
        imo: 'IMO-9876548',
        cargo: {
          type: 'coking-coal',
          quantity: 48000,
          origin: 'Australia',
          supplier: 'Aussie Coal Ltd'
        },
        quality: {
          gcv: 6900,
          ash: 11,
          sulfur: 0.65,
          moisture: 7.5
        },
        laycan: {
          start: new Date('2024-12-05'),
          end: new Date('2024-12-15')
        },
        eta: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
        status: 'in-transit',
        dischargePort: portMap['INHAL'] || 'INHAL',
        currentLocation: {
          latitude: 22.0333,
          longitude: 88.0833, // Near Haldia
          lastUpdated: new Date()
        },
        portAssignments: [{
          port: portMap['INHAL'],
          quantity: 48000,
          sequence: 1,
          estimatedDischargeTime: 38,
          status: 'pending'
        }]
      }
    ];

    const createdVessels = await Vessel.insertMany(vessels);
    console.log(`✓ ${createdVessels.length} vessels seeded successfully`);

    console.log('\n📍 Vessel Details:');
    createdVessels.forEach(vessel => {
      const portName = ports.find(p => p._id.toString() === vessel.portAssignments[0]?.port?.toString())?.name || 'Unknown';
      console.log(`  ${vessel.vesselName} (${vessel.vesselCode})`);
      console.log(`    Location: ${vessel.currentLocation.latitude}°N, ${vessel.currentLocation.longitude}°E`);
      console.log(`    Status: ${vessel.status}`);
      console.log(`    Cargo: ${vessel.cargo.type} - ${vessel.cargo.quantity.toLocaleString()} MT`);
      console.log(`    Discharge Port: ${portName}`);
      console.log(`    ETA: ${vessel.eta.toLocaleDateString()}\n`);
    });

    console.log('✅ Vessel seeding completed with discharge ports!');
    console.log('All vessels now have:');
    console.log('  ✓ Cargo quantity');
    console.log('  ✓ Discharge port assigned');
    console.log('  ✓ ETA specified');
    console.log('\n✅ Ready for dispatch plan submission!\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding vessels:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

seedVesselsWithPorts();
