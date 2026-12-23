require('dotenv').config();
const mongoose = require('mongoose');
const Port = require('../models/Port');

/**
 * Add Tuticorin Port as the 5th port
 * Run this script to add a 5th port to the database
 */
const addTuticorinPort = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB\n');

    // Check if port already exists
    const existing = await Port.findOne({ code: 'INTUT' });
    if (existing) {
      console.log('⚠️  Tuticorin Port already exists');
      console.log(`   Name: ${existing.name}`);
      console.log(`   Code: ${existing.code}`);
      process.exit(0);
    }

    // Create Tuticorin Port
    const tuticorin = new Port({
      name: 'Tuticorin Port',
      code: 'INTUT',
      location: {
        state: 'Tamil Nadu',
        coordinates: {
          latitude: 8.7642,
          longitude: 78.1348
        }
      },
      capacity: {
        coal: 45000,
        limestone: 22000
      },
      berths: {
        coal: 2,
        limestone: 1,
        available: 2
      },
      dischargingRate: {
        coal: 6500,
        limestone: 4000
      },
      charges: {
        portCharges: 400,
        demurrageRate: 11000,
        storageCharges: 40
      },
      railConnectivity: 'good',
      currentStatus: {
        occupancy: 55,
        congestion: 45,
        avgWaitTime: 10,
        vesselsAtPort: 1,
        railRakesAvailable: 10
      },
      weatherConditions: {
        condition: 'Clear',
        impactLevel: 'none',
        lastUpdated: new Date()
      },
      specialRules: [],
      isActive: true
    });
    
    await tuticorin.save();
    console.log('✅ Tuticorin Port added successfully\n');
    
    // Show all ports
    const allPorts = await Port.find({ isActive: true });
    console.log(`Total Active Ports: ${allPorts.length}\n`);
    console.log('All Ports:');
    console.log('='.repeat(60));
    allPorts.forEach((port, idx) => {
      console.log(`${idx + 1}. ${port.name} (${port.code}) - ${port.location.state}`);
    });
    console.log('='.repeat(60));
    
    console.log('\n✅ Port successfully added to database');
    console.log('   The optimization module will automatically use this port');
    console.log('   No code changes needed!\n');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error adding port:', error.message);
    process.exit(1);
  }
};

addTuticorinPort();
