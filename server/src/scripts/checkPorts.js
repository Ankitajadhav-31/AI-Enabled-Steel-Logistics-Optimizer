require('dotenv').config();
const mongoose = require('mongoose');
const Port = require('../models/Port');

const checkPorts = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB\n');

    const ports = await Port.find();
    
    console.log(`Total Ports in Database: ${ports.length}\n`);
    console.log('Port Details:');
    console.log('='.repeat(60));
    
    ports.forEach((port, idx) => {
      console.log(`\n${idx + 1}. ${port.name} (${port.code})`);
      console.log(`   Location: ${port.location?.state || 'N/A'}`);
      console.log(`   Coal Capacity: ${port.capacity?.coal?.toLocaleString() || 0} MT`);
      console.log(`   Limestone Capacity: ${port.capacity?.limestone?.toLocaleString() || 0} MT`);
      console.log(`   Berths: ${port.berths?.coal || 0} (Coal), ${port.berths?.limestone || 0} (Limestone)`);
      console.log(`   Discharging Rate: ${port.dischargingRate?.coal?.toLocaleString() || 0} MT/day (Coal)`);
      console.log(`   Status: ${port.isActive ? 'Active' : 'Inactive'}`);
    });
    
    console.log('\n' + '='.repeat(60));
    console.log(`\n✅ Total Active Ports: ${ports.filter(p => p.isActive).length}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
};

checkPorts();
