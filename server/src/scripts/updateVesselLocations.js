const mongoose = require('mongoose');
const Vessel = require('../models/Vessel');
require('dotenv').config();

/**
 * Update vessel locations with sample coordinates
 * Run this script to add location data to existing vessels
 */
const updateVesselLocations = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB');

    // Sample locations in Indian Ocean / Bay of Bengal
    const sampleLocations = [
      { lat: 15.5, lng: 80.2, name: 'Near Vizag' },
      { lat: 18.8, lng: 75.5, name: 'Arabian Sea' },
      { lat: 20.2644, lng: 86.6947, name: 'Paradip Port' },
      { lat: 22.0333, lng: 88.0833, name: 'Haldia Port' },
      { lat: 17.6868, lng: 83.2185, name: 'Vizag Port' },
      { lat: 16.5, lng: 82.0, name: 'Bay of Bengal' },
      { lat: 19.0, lng: 78.0, name: 'Central Arabian Sea' },
      { lat: 14.0, lng: 81.0, name: 'South Bay of Bengal' }
    ];

    const vessels = await Vessel.find();
    
    if (vessels.length === 0) {
      console.log('⚠️  No vessels found in database');
      console.log('   Run seedData.js first to create vessels');
      process.exit(0);
    }

    console.log(`\nUpdating locations for ${vessels.length} vessels...\n`);
    
    let updated = 0;
    for (let i = 0; i < vessels.length; i++) {
      const vessel = vessels[i];
      
      // Select a location (cycle through available locations)
      const baseLocation = sampleLocations[i % sampleLocations.length];
      
      // Add some randomness to make vessels spread out
      const latitude = baseLocation.lat + (Math.random() - 0.5) * 2;
      const longitude = baseLocation.lng + (Math.random() - 0.5) * 2;
      
      vessel.currentLocation = {
        latitude: parseFloat(latitude.toFixed(4)),
        longitude: parseFloat(longitude.toFixed(4)),
        lastUpdated: new Date()
      };
      
      await vessel.save();
      updated++;
      
      console.log(`✓ ${vessel.vesselName} (${vessel.vesselCode})`);
      console.log(`  Location: ${latitude.toFixed(4)}°N, ${longitude.toFixed(4)}°E`);
      console.log(`  Near: ${baseLocation.name}\n`);
    }

    console.log(`\n✅ Successfully updated ${updated} vessel locations`);
    console.log('\nVessels are now ready for map tracking!');
    console.log('Navigate to Vessel Tracking page to see them on the map.\n');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error updating vessel locations:', error.message);
    process.exit(1);
  }
};

// Run the update
updateVesselLocations();
