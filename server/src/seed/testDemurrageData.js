const mongoose = require('mongoose');
const DemurrageRate = require('../models/DemurrageRate');
require('dotenv').config();

async function testData() {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics');
        console.log('✓ Connected to MongoDB');

        // Check all rates
        const allRates = await DemurrageRate.find({});
        console.log(`\nFound ${allRates.length} demurrage rates:`);
        allRates.forEach(rate => {
            console.log(`- ${rate.portCode}: $${rate.rateUsdPerDay}/day (effective: ${rate.effectiveFrom})`);
        });

        // Test the static method
        console.log('\n🧪 Testing getActiveRate method...');
        const paradipRate = await DemurrageRate.getActiveRate('PARADIP', new Date());
        if (paradipRate) {
            console.log(`✓ Found PARADIP rate: $${paradipRate.rateUsdPerDay}/day`);
        } else {
            console.log('❌ PARADIP rate not found');
        }

        await mongoose.connection.close();
        console.log('\n✓ Database connection closed');

    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

testData();
