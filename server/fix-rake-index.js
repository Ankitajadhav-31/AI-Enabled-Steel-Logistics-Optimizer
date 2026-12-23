/**
 * Fix Rake Collection - Drop Geospatial Index
 * This script drops the problematic geospatial index on currentLocation
 */

const mongoose = require('mongoose');
require('dotenv').config();

async function fixRakeIndex() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB\n');
    
    const db = mongoose.connection.db;
    const collection = db.collection('rakes');
    
    // Get all indexes
    console.log('Current indexes on rakes collection:');
    const indexes = await collection.indexes();
    indexes.forEach(idx => {
      console.log(`  - ${idx.name}:`, JSON.stringify(idx.key));
    });
    console.log('');
    
    // Drop the geospatial index if it exists
    try {
      await collection.dropIndex('currentLocation_2dsphere');
      console.log('✓ Dropped currentLocation_2dsphere index');
    } catch (err) {
      if (err.code === 27) {
        console.log('ℹ currentLocation_2dsphere index does not exist');
      } else {
        console.log('⚠ Could not drop index:', err.message);
      }
    }
    
    // Try dropping by key pattern
    try {
      await collection.dropIndex({ currentLocation: '2dsphere' });
      console.log('✓ Dropped currentLocation geospatial index');
    } catch (err) {
      if (err.code === 27) {
        console.log('ℹ No geospatial index on currentLocation');
      }
    }
    
    // Clear the collection
    console.log('\nClearing rakes collection...');
    const deleteResult = await collection.deleteMany({});
    console.log(`✓ Deleted ${deleteResult.deletedCount} documents`);
    
    // Show remaining indexes
    console.log('\nRemaining indexes:');
    const remainingIndexes = await collection.indexes();
    remainingIndexes.forEach(idx => {
      console.log(`  - ${idx.name}:`, JSON.stringify(idx.key));
    });
    
    console.log('\n✅ Rake collection fixed!');
    console.log('Now you can import the rake data using:');
    console.log('  mongoimport --db=steel-logistics --collection=rakes --file=rakes-import-no-location.ndjson');
    console.log('\nOr run: node server/scripts/seed-rakes.js');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

fixRakeIndex();
