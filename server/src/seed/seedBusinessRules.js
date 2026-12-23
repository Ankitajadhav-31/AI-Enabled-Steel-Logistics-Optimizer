/**
 * Business Rules Seeder
 * Seeds business rules, versions, and test contexts
 */

const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const BusinessRule = require('../models/BusinessRule');
const BusinessRuleVersion = require('../models/BusinessRuleVersion');

const SEED_DATA_PATH = path.join(__dirname, '../seed-data/rules');

async function loadJSON(filename) {
    const filePath = path.join(SEED_DATA_PATH, filename);
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
}

async function seedBusinessRules() {
    try {
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics';
        await mongoose.connect(mongoUri);
        console.log('✓ Connected to MongoDB');

        // Drop old indexes that might conflict
        console.log('Dropping old indexes...');
        try {
            await mongoose.connection.collection('businessrules').dropIndex('code_1');
            console.log('✓ Dropped old code_1 index');
        } catch (e) {
            // Index might not exist, that's fine
            console.log('Note: code_1 index not found (OK)');
        }

        // Clear existing data - delete ALL business rules
        console.log('Clearing existing business rules data...');
        await BusinessRule.deleteMany({});
        await BusinessRuleVersion.deleteMany({});

        // Load seed data
        console.log('Loading seed data...');
        const rulesData = await loadJSON('business_rules_seed.json');
        const versionsData = await loadJSON('rule_versions_seed.json');

        // Create rules
        console.log('Creating business rules...');
        for (const ruleData of rulesData) {
            const rule = new BusinessRule({
                ...ruleData,
                createdAt: new Date(ruleData.createdAt)
            });

            // Find active version
            const activeVersion = versionsData.find(v => v.ruleId === ruleData.ruleId && v.status === 'ACTIVE');
            if (activeVersion) {
                rule.activeVersionId = activeVersion.versionId;
            }

            await rule.save();
            console.log(`✓ Created rule: ${rule.ruleId} - ${rule.name}`);
        }

        // Create versions
        console.log('Creating rule versions...');
        for (const versionData of versionsData) {
            const version = new BusinessRuleVersion({
                ...versionData,
                createdAt: new Date(versionData.createdAt),
                activatedAt: versionData.status === 'ACTIVE' ? new Date(versionData.createdAt) : null
            });
            await version.save();
            console.log(`✓ Created version: ${version.versionId}`);
        }

        console.log('\n========================================');
        console.log('Business Rules Seed Complete!');
        console.log('========================================');
        console.log(`Rules created: ${rulesData.length}`);
        console.log(`Versions created: ${versionsData.length}`);
        console.log('========================================\n');

        await mongoose.disconnect();
        console.log('✓ Disconnected from MongoDB');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding business rules:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    seedBusinessRules();
}

module.exports = seedBusinessRules;
