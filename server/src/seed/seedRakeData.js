/**
 * Seed Rake and Rail Constraint Data
 * 
 * Populates:
 * - Rakes (fleet)
 * - RakeAvailabilitySlots
 * - RakeTurnaroundRules
 * - SidingCapacity
 * - RailConstraintConfig
 */

const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Import models
const Rake = require('../models/Rake');
const RakeAvailabilitySlot = require('../models/RakeAvailabilitySlot');
const RakeTurnaroundRule = require('../models/RakeTurnaroundRule');
const SidingCapacity = require('../models/SidingCapacity');
const RailConstraintConfig = require('../models/RailConstraintConfig');

async function seedRakeData() {
    try {
        console.log('🚂 Starting rake data seeding...\n');

        // 1. Seed Rakes
        const rakesPath = path.join(__dirname, '../seed-data/Rakes.json');
        const rakesData = JSON.parse(fs.readFileSync(rakesPath, 'utf8'));

        for (const rake of rakesData) {
            await Rake.findOneAndUpdate(
                { rakeId: rake.rakeId },
                rake,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted Rake: ${rake.rakeId}`);
        }

        // 2. Seed RakeAvailabilitySlots
        const slotsPath = path.join(__dirname, '../seed-data/RakeAvailabilitySlots.json');
        const slotsData = JSON.parse(fs.readFileSync(slotsPath, 'utf8'));

        for (const slot of slotsData) {
            await RakeAvailabilitySlot.findOneAndUpdate(
                {
                    rakeId: slot.rakeId,
                    portCode: slot.portCode,
                    availableFrom: slot.availableFrom
                },
                slot,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted Availability Slot: ${slot.rakeId} at ${slot.portCode}`);
        }

        // 3. Seed RakeTurnaroundRules
        const turnaroundPath = path.join(__dirname, '../seed-data/RakeTurnaroundRules.json');
        const turnaroundData = JSON.parse(fs.readFileSync(turnaroundPath, 'utf8'));

        for (const rule of turnaroundData) {
            await RakeTurnaroundRule.findOneAndUpdate(
                {
                    portCode: rule.portCode,
                    rakeType: rule.rakeType
                },
                rule,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted Turnaround Rule: ${rule.portCode} - ${rule.rakeType}`);
        }

        // 4. Seed SidingCapacity
        const sidingPath = path.join(__dirname, '../seed-data/SidingCapacity.json');
        const sidingData = JSON.parse(fs.readFileSync(sidingPath, 'utf8'));

        for (const siding of sidingData) {
            await SidingCapacity.findOneAndUpdate(
                {
                    portCode: siding.portCode,
                    sidingId: siding.sidingId
                },
                siding,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted Siding Capacity: ${siding.portCode} - ${siding.sidingId}`);
        }

        // 5. Seed RailConstraintConfig
        const configPath = path.join(__dirname, '../seed-data/RailConstraintConfig.json');
        const configData = JSON.parse(fs.readFileSync(configPath, 'utf8'));

        for (const config of configData) {
            await RailConstraintConfig.findOneAndUpdate(
                { configId: config.configId },
                config,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted Rail Constraint Config: ${config.configId}`);
        }

        console.log('\n✨ Rake data seeding completed successfully!');
        console.log('\nSummary:');
        console.log(`- Rakes: ${rakesData.length}`);
        console.log(`- Availability Slots: ${slotsData.length}`);
        console.log(`- Turnaround Rules: ${turnaroundData.length}`);
        console.log(`- Siding Capacities: ${sidingData.length}`);
        console.log(`- Rail Configs: ${configData.length}`);

        return {
            success: true,
            counts: {
                rakes: rakesData.length,
                slots: slotsData.length,
                turnaroundRules: turnaroundData.length,
                sidings: sidingData.length,
                configs: configData.length
            }
        };

    } catch (error) {
        console.error('❌ Error seeding rake data:', error);
        throw error;
    }
}

// Run if called directly
if (require.main === module) {
    const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/logistics-db';

    mongoose.connect(dbUri)
        .then(() => {
            console.log('📦 Connected to MongoDB');
            return seedRakeData();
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

module.exports = seedRakeData;
