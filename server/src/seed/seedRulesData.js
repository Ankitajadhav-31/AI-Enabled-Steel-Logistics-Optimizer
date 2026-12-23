const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const BusinessRule = require('../models/BusinessRule');
const PortCallRule = require('../models/PortCallRule');
const SequenceRule = require('../models/SequenceRule');
require('dotenv').config();

// Load JSON data
const businessRules = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../seed-data/BusinessRule.json'), 'utf8')
);
const portCallRules = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../seed-data/PortCallRule.json'), 'utf8')
);
const sequenceRules = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../seed-data/SequenceRule.json'), 'utf8')
);

async function seedRulesData() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics');
        console.log('✓ Connected to MongoDB');
        console.log('✓ Database name:', mongoose.connection.name);

        // Clear existing data
        console.log('\n🗑️  Clearing existing rules data...');
        await BusinessRule.deleteMany({});
        await PortCallRule.deleteMany({});
        await SequenceRule.deleteMany({});
        console.log('✓ Cleared existing data');

        // Seed Business Rules
        console.log('\n📋 Seeding Business Rules...');
        const insertedBusinessRules = await BusinessRule.insertMany(businessRules);
        console.log(`✓ Inserted ${insertedBusinessRules.length} business rules`);

        // Seed Port Call Rules
        console.log('\n🚢 Seeding Port Call Rules...');
        const insertedPortCallRules = await PortCallRule.insertMany(portCallRules);
        console.log(`✓ Inserted ${insertedPortCallRules.length} port call rules`);

        // Seed Sequence Rules
        console.log('\n🔢 Seeding Sequence Rules...');
        const insertedSequenceRules = await SequenceRule.insertMany(sequenceRules);
        console.log(`✓ Inserted ${insertedSequenceRules.length} sequence rules`);

        console.log('\n✅ Rules Data Seeding Complete!');
        console.log('═══════════════════════════════════════');
        console.log(`Business Rules: ${insertedBusinessRules.length}`);
        console.log(`Port Call Rules: ${insertedPortCallRules.length}`);
        console.log(`Sequence Rules: ${insertedSequenceRules.length}`);
        console.log('═══════════════════════════════════════');

        // Test data retrieval
        console.log('\n🧪 Testing data retrieval...');

        // Test 1: Get global max port calls rule
        const globalRule = await BusinessRule.getRuleByCode('GLOBAL_MAX_PORT_CALLS');
        if (globalRule) {
            console.log(`✓ Test 1: Found GLOBAL_MAX_PORT_CALLS: ${globalRule.value} ports`);
        }

        // Test 2: Get Haldia sequencing rule
        const haldiaRule = await BusinessRule.getRuleByCode('HALDIA_SEQUENCING');
        if (haldiaRule) {
            console.log(`✓ Test 2: Found HALDIA_SEQUENCING: ${haldiaRule.value}`);
        }

        // Test 3: Get port call rules
        const portCallRulesList = await PortCallRule.find({ isActive: true });
        console.log(`✓ Test 3: Found ${portCallRulesList.length} active port call rules`);

        // Test 4: Get sequence rules
        const sequenceRulesList = await SequenceRule.find({ isActive: true });
        console.log(`✓ Test 4: Found ${sequenceRulesList.length} active sequence rules`);

        // Test 5: Test Haldia sequence rule
        const haldiaSeqRule = await SequenceRule.findOne({ portCode: 'HALDIA' });
        if (haldiaSeqRule) {
            console.log(`✓ Test 5: Haldia must be at position ${haldiaSeqRule.requiredPosition}`);
        }

        await mongoose.connection.close();
        console.log('\n✓ Database connection closed');

    } catch (error) {
        console.error('❌ Error seeding rules data:', error);
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    seedRulesData();
}

module.exports = seedRulesData;
