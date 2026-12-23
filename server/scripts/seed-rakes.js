/**
 * Seed Rakes Data
 * 
 * Run this script to populate the database with sample rake data
 * Usage: node server/scripts/seed-rakes.js
 */

const mongoose = require('mongoose');
const Rake = require('../src/models/Rake');
require('dotenv').config();

// Sample rake data
const sampleRakes = [
  {
    rakeId: 'RAKE-001',
    rakeType: 'BOXN',
    capacityTons: 3600,
    tareWeightTons: 450,
    owner: 'IR',
    availableFrom: new Date('2024-12-01'),
    homeDepot: 'Haldia',
    currentLocation: 'Haldia Port',
    maxLoadTons: 3600,
    status: 'ACTIVE',
    notes: 'Standard coal rake for Haldia operations'
  },
  {
    rakeId: 'RAKE-002',
    rakeType: 'BCN',
    capacityTons: 4000,
    tareWeightTons: 500,
    owner: 'PRIVATE',
    availableFrom: new Date('2024-12-01'),
    homeDepot: 'Paradip',
    currentLocation: 'Paradip Port',
    maxLoadTons: 4000,
    status: 'ACTIVE',
    notes: 'High capacity rake for bulk cargo'
  },
  {
    rakeId: 'RAKE-003',
    rakeType: 'BOBRN',
    capacityTons: 3800,
    tareWeightTons: 480,
    owner: 'LEASED',
    availableFrom: new Date('2024-12-05'),
    homeDepot: 'Vizag',
    currentLocation: 'In Transit to Haldia',
    maxLoadTons: 3800,
    status: 'ACTIVE',
    notes: 'Leased from private operator, bottom discharge type'
  },
  {
    rakeId: 'RAKE-004',
    rakeType: 'BCNA',
    capacityTons: 3600,
    tareWeightTons: 450,
    owner: 'IR',
    availableFrom: new Date('2024-12-10'),
    homeDepot: 'Haldia',
    currentLocation: 'Maintenance Yard',
    maxLoadTons: 3600,
    status: 'MAINTENANCE',
    notes: 'Under scheduled maintenance, available from Dec 10',
    lastMaintenanceDate: new Date('2024-11-25'),
    nextMaintenanceDue: new Date('2025-02-25')
  },
  {
    rakeId: 'RAKE-005',
    rakeType: 'BCNHL',
    capacityTons: 4200,
    tareWeightTons: 520,
    owner: 'IR',
    availableFrom: new Date('2024-12-01'),
    homeDepot: 'Paradip',
    currentLocation: 'Paradip Port',
    maxLoadTons: 4200,
    status: 'ACTIVE',
    notes: 'Heavy load capacity for iron ore'
  },
  {
    rakeId: 'RAKE-006',
    rakeType: 'BOXN',
    capacityTons: 3600,
    tareWeightTons: 450,
    owner: 'IR',
    availableFrom: new Date('2024-12-01'),
    homeDepot: 'Haldia',
    currentLocation: 'Haldia Port',
    maxLoadTons: 3600,
    status: 'ACTIVE',
    notes: 'General purpose rake'
  },
  {
    rakeId: 'RAKE-007',
    rakeType: 'BCN',
    capacityTons: 3800,
    tareWeightTons: 470,
    owner: 'PRIVATE',
    availableFrom: new Date('2024-12-03'),
    homeDepot: 'Paradip',
    currentLocation: 'Paradip Port',
    maxLoadTons: 3800,
    status: 'ACTIVE',
    notes: 'Private operator rake'
  },
  {
    rakeId: 'RAKE-008',
    rakeType: 'BCNA',
    capacityTons: 3600,
    tareWeightTons: 450,
    owner: 'IR',
    availableFrom: new Date('2024-12-01'),
    homeDepot: 'Vizag',
    currentLocation: 'Vizag Port',
    maxLoadTons: 3600,
    status: 'ACTIVE',
    notes: 'Air-braked covered wagon'
  },
  {
    rakeId: 'RAKE-009',
    rakeType: 'BOBRN',
    capacityTons: 3800,
    tareWeightTons: 480,
    owner: 'LEASED',
    availableFrom: new Date('2024-12-02'),
    homeDepot: 'Haldia',
    currentLocation: 'Haldia Port',
    maxLoadTons: 3800,
    status: 'ACTIVE',
    notes: 'Bottom discharge hopper, ideal for quick unloading'
  },
  {
    rakeId: 'RAKE-010',
    rakeType: 'BCNHL',
    capacityTons: 4200,
    tareWeightTons: 520,
    owner: 'IR',
    availableFrom: new Date('2024-12-01'),
    homeDepot: 'Haldia',
    currentLocation: 'Haldia Port',
    maxLoadTons: 4200,
    status: 'ACTIVE',
    notes: 'High capacity for heavy loads'
  }
];

async function seedRakes() {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics';
    console.log('Connecting to MongoDB...');
    await mongoose.connect(mongoUri);
    console.log('✓ Connected to MongoDB');
    
    // Clear existing rakes
    console.log('Clearing existing rakes...');
    const deleteResult = await Rake.deleteMany({});
    console.log(`✓ Deleted ${deleteResult.deletedCount} existing rakes`);
    
    // Insert sample rakes
    console.log('Inserting sample rakes...');
    const insertedRakes = await Rake.insertMany(sampleRakes);
    console.log(`✓ Inserted ${insertedRakes.length} sample rakes`);
    
    // Verify
    const count = await Rake.countDocuments();
    console.log(`✓ Total rakes in database: ${count}`);
    
    // Show summary by type
    const byType = await Rake.aggregate([
      { $group: { _id: '$rakeType', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);
    
    console.log('\nRakes by type:');
    byType.forEach(item => {
      console.log(`  ${item._id}: ${item.count}`);
    });
    
    // Show summary by status
    const byStatus = await Rake.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);
    
    console.log('\nRakes by status:');
    byStatus.forEach(item => {
      console.log(`  ${item._id}: ${item.count}`);
    });
    
    console.log('\n✓ Rake seeding completed successfully!');
    process.exit(0);
    
  } catch (error) {
    console.error('✗ Error seeding rakes:', error);
    process.exit(1);
  }
}

// Run the seeding
seedRakes();
