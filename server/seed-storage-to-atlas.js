const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const PortStorageRate = require('./src/models/PortStorageRate');
const StockLot = require('./src/models/StockLot');
const StoragePenaltyRule = require('./src/models/StoragePenaltyRule');

// HARDCODED Atlas URI - Replace with your actual URI
const ATLAS_URI = 'mongodb+srv://Gaurav5327:Gaurav%402005@cluster0.rtags.mongodb.net/Logistics-AI';

// Load JSON data
const portStorageRates = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'src/seed-data/PortStorageRate.json'), 'utf8')
);
const stockLots = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'src/seed-data/StockLot.json'), 'utf8')
);
const storagePenaltyRules = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'src/seed-data/StoragePenaltyRule.json'), 'utf8')
);

async function seedToAtlas() {
    try {
        console.log('Connecting to MongoDB Atlas...');
        console.log('Database:', ATLAS_URI.split('/').pop().split('?')[0]);

        await mongoose.connect(ATLAS_URI);
        console.log('✓ Connected to MongoDB Atlas');
        console.log('✓ Database name:', mongoose.connection.name);

        // Clear existing data
        console.log('\n🗑️  Clearing existing storage data...');
        await PortStorageRate.deleteMany({});
        await StockLot.deleteMany({});
        await StoragePenaltyRule.deleteMany({});
        console.log('✓ Cleared existing data');

        // Seed Port Storage Rates
        console.log('\n📊 Seeding Port Storage Rates...');
        const insertedRates = await PortStorageRate.insertMany(portStorageRates);
        console.log(`✓ Inserted ${insertedRates.length} port storage rates`);

        // Seed Stock Lots
        console.log('\n📦 Seeding Stock Lots...');
        const insertedLots = await StockLot.insertMany(stockLots);
        console.log(`✓ Inserted ${insertedLots.length} stock lots`);

        // Seed Storage Penalty Rules
        console.log('\n⚠️  Seeding Storage Penalty Rules...');
        const insertedRules = await StoragePenaltyRule.insertMany(storagePenaltyRules);
        console.log(`✓ Inserted ${insertedRules.length} storage penalty rules`);

        console.log('\n✅ Atlas Storage Data Seeding Complete!');
        console.log('═══════════════════════════════════════');
        console.log(`Port Storage Rates: ${insertedRates.length}`);
        console.log(`Stock Lots: ${insertedLots.length}`);
        console.log(`Storage Penalty Rules: ${insertedRules.length}`);
        console.log('═══════════════════════════════════════');

        // Test data retrieval
        console.log('\n🧪 Testing data retrieval...');

        // Test 1: Get storage rate
        const testRate = await PortStorageRate.getActiveRate('PARADIP', new Date());
        if (testRate) {
            console.log(`✓ Test 1: Found rate for PARADIP: ₹${testRate.storagePerTonPerDayInr}/ton/day`);
        }

        // Test 2: Get stock lots
        const testLots = await StockLot.find({ portCode: 'PARADIP' });
        console.log(`✓ Test 2: Found ${testLots.length} lots at PARADIP`);

        // Test 3: Calculate total stock
        const totalStock = await StockLot.getTotalStock('PARADIP');
        console.log(`✓ Test 3: Total stock at PARADIP: ${totalStock.totalTons} tons (${totalStock.availableTons} available)`);

        // Test 4: Get penalty rules
        const testRules = await StoragePenaltyRule.getActiveRules('PARADIP', new Date());
        console.log(`✓ Test 4: Found ${testRules.length} penalty rules for PARADIP`);

        await mongoose.connection.close();
        console.log('\n✓ Database connection closed');

    } catch (error) {
        console.error('❌ Error seeding to Atlas:', error.message);
        process.exit(1);
    }
}

seedToAtlas();
