/**
 * Seed Haldia Sequence Rules and Lightering Data
 * 
 * Populates:
 * - SequenceRule (Haldia must be second)
 * - LighteringRule (Deep-water pre-discharge requirements)
 * - PortHydrography (Port depth and capabilities)
 * - OverridePolicy (Approval workflow rules)
 */

const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Import models
const SequenceRule = require('../models/SequenceRule');
const LighteringRule = require('../models/LighteringRule');
const PortHydrography = require('../models/PortHydrography');

async function seedHaldiaSequenceData() {
    try {
        console.log('🌱 Starting Haldia sequence data seeding...');

        // 1. Seed SequenceRule
        const sequenceRulesPath = path.join(__dirname, '../seed-data/HaldiaSequenceRule.json');
        const sequenceRulesData = JSON.parse(fs.readFileSync(sequenceRulesPath, 'utf8'));

        for (const rule of sequenceRulesData) {
            await SequenceRule.findOneAndUpdate(
                { sequenceId: rule.sequenceId },
                rule,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted SequenceRule: ${rule.sequenceId}`);
        }

        // 2. Seed LighteringRule
        const lighteringRulesPath = path.join(__dirname, '../seed-data/LighteringRule.json');
        const lighteringRulesData = JSON.parse(fs.readFileSync(lighteringRulesPath, 'utf8'));

        for (const rule of lighteringRulesData) {
            await LighteringRule.findOneAndUpdate(
                { ruleId: rule.ruleId },
                rule,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted LighteringRule: ${rule.ruleId}`);
        }

        // 3. Seed PortHydrography
        const portsPath = path.join(__dirname, '../seed-data/PortsHydrography.json');
        const portsData = JSON.parse(fs.readFileSync(portsPath, 'utf8'));

        for (const port of portsData) {
            await PortHydrography.findOneAndUpdate(
                { portCode: port.portCode },
                port,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted PortHydrography: ${port.portCode} - ${port.name}`);
        }

        console.log('\n✨ Haldia sequence data seeding completed successfully!');
        console.log('\nSummary:');
        console.log(`- SequenceRules: ${sequenceRulesData.length}`);
        console.log(`- LighteringRules: ${lighteringRulesData.length}`);
        console.log(`- Ports: ${portsData.length}`);

        return {
            success: true,
            counts: {
                sequenceRules: sequenceRulesData.length,
                lighteringRules: lighteringRulesData.length,
                ports: portsData.length
            }
        };

    } catch (error) {
        console.error('❌ Error seeding Haldia sequence data:', error);
        throw error;
    }
}

// Run if called directly
if (require.main === module) {
    const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/logistics-db';

    mongoose.connect(dbUri)
        .then(() => {
            console.log('📦 Connected to MongoDB');
            return seedHaldiaSequenceData();
        })
        .then(() => {
            console.log('✅ Seeding complete');
            process.exit(0);
        })
        .catch(error => {
            console.error('❌ Seeding failed:', error);
            process.exit(1);
        });
}

module.exports = seedHaldiaSequenceData;
