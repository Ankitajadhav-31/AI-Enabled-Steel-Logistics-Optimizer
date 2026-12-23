/**
 * Seed Default Alert Rules
 */

const mongoose = require('mongoose');
const AlertRule = require('../models/AlertRule');
const { v4: uuidv4 } = require('uuid');

const defaultRules = [
    {
        ruleId: uuidv4(),
        name: 'Port Congestion Critical',
        description: 'Alert when port utilization exceeds 90%',
        type: 'PORT_CONGESTION',
        severity: 'CRITICAL',
        enabled: true,
        conditions: [
            { field: 'utilizationPct', operator: 'gte', value: 90 }
        ],
        title: 'Critical Port Congestion at {{portName}}',
        message: 'Port {{portName}} ({{portCode}}) is at {{utilizationPct}}% capacity with {{vesselCount}} vessels',
        metadata: {
            category: 'operations',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Port Congestion Warning',
        description: 'Alert when port utilization exceeds 75%',
        type: 'PORT_CONGESTION',
        severity: 'WARN',
        enabled: true,
        conditions: [
            { field: 'utilizationPct', operator: 'gte', value: 75 },
            { field: 'utilizationPct', operator: 'lt', value: 90 }
        ],
        title: 'Port Congestion Warning at {{portName}}',
        message: 'Port {{portName}} ({{portCode}}) is at {{utilizationPct}}% capacity',
        metadata: {
            category: 'operations',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Low Plant Stock Critical',
        description: 'Alert when plant stock falls below 20%',
        type: 'PLANT_STOCK',
        severity: 'CRITICAL',
        enabled: true,
        conditions: [
            { field: 'stockLevel', operator: 'lte', value: 20 }
        ],
        title: 'Critical Low Stock at {{plantName}}',
        message: 'Plant {{plantName}} ({{plantCode}}) stock at {{stockLevel}}% ({{currentStock}} MT)',
        metadata: {
            category: 'inventory',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Low Plant Stock Warning',
        description: 'Alert when plant stock falls below 40%',
        type: 'PLANT_STOCK',
        severity: 'WARN',
        enabled: true,
        conditions: [
            { field: 'stockLevel', operator: 'lte', value: 40 },
            { field: 'stockLevel', operator: 'gt', value: 20 }
        ],
        title: 'Low Stock Warning at {{plantName}}',
        message: 'Plant {{plantName}} ({{plantCode}}) stock at {{stockLevel}}%',
        metadata: {
            category: 'inventory',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'High Plant Stock',
        description: 'Alert when plant stock exceeds 95%',
        type: 'PLANT_STOCK',
        severity: 'WARN',
        enabled: true,
        conditions: [
            { field: 'stockLevel', operator: 'gte', value: 95 }
        ],
        title: 'High Stock Level at {{plantName}}',
        message: 'Plant {{plantName}} ({{plantCode}}) stock at {{stockLevel}}% - near capacity',
        metadata: {
            category: 'inventory',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Rake Shortage Critical',
        description: 'Alert when available rakes fall below 10%',
        type: 'RAKE_CONGESTION',
        severity: 'CRITICAL',
        enabled: true,
        conditions: [
            { field: 'utilizationPct', operator: 'gte', value: 90 }
        ],
        title: 'Critical Rake Shortage',
        message: 'Only {{availableRakes}} rakes available out of {{totalRakes}} ({{utilizationPct}}% utilized)',
        metadata: {
            category: 'logistics',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Vessel Delay Significant',
        description: 'Alert when vessel is delayed by more than 24 hours',
        type: 'VESSEL_DELAY',
        severity: 'WARN',
        enabled: true,
        conditions: [
            { field: 'delayHours', operator: 'gte', value: 24 }
        ],
        title: 'Vessel Delay: {{vesselName}}',
        message: 'Vessel {{vesselName}} delayed by {{delayHours}} hours',
        metadata: {
            category: 'operations',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Demurrage Risk',
        description: 'Alert when vessel approaches demurrage threshold',
        type: 'DEMURRAGE',
        severity: 'WARN',
        enabled: true,
        conditions: [
            { field: 'daysInPort', operator: 'gte', value: 2.5 }
        ],
        title: 'Demurrage Risk: {{vesselId}}',
        message: 'Vessel in port for {{daysInPort}} days, approaching {{allowedDays}} day limit',
        metadata: {
            category: 'financial',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Demurrage Incurred',
        description: 'Alert when demurrage charges are incurred',
        type: 'DEMURRAGE',
        severity: 'CRITICAL',
        enabled: true,
        conditions: [
            { field: 'demurrageCost', operator: 'gt', value: 0 }
        ],
        title: 'Demurrage Charges Incurred: {{vesselId}}',
        message: 'Demurrage cost: ${{demurrageCost}} for {{daysInPort}} days in port',
        metadata: {
            category: 'financial',
            autoCreated: true
        }
    },
    {
        ruleId: uuidv4(),
        name: 'Plan Deviation Significant',
        description: 'Alert when plan deviates by more than 15%',
        type: 'PLAN_DEVIATION',
        severity: 'WARN',
        enabled: true,
        conditions: [
            { field: 'deviationPct', operator: 'gte', value: 15 }
        ],
        title: 'Plan Deviation Detected',
        message: 'Plan {{planId}} deviating by {{deviationPct}}% on {{metric}}',
        metadata: {
            category: 'planning',
            autoCreated: true
        }
    }
];

async function seedAlertRules() {
    try {
        console.log('Seeding alert rules...');

        // Clear existing auto-created rules
        await AlertRule.deleteMany({ 'metadata.autoCreated': true });
        console.log('Cleared existing auto-created rules');

        // Insert default rules
        const result = await AlertRule.insertMany(defaultRules);
        console.log(`✓ Created ${result.length} default alert rules`);

        return result;
    } catch (error) {
        console.error('Error seeding alert rules:', error);
        throw error;
    }
}

// Run if called directly
if (require.main === module) {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/haldia';

    mongoose.connect(mongoUri)
        .then(() => {
            console.log('Connected to MongoDB');
            return seedAlertRules();
        })
        .then(() => {
            console.log('Alert rules seeded successfully');
            process.exit(0);
        })
        .catch(error => {
            console.error('Seeding failed:', error);
            process.exit(1);
        });
}

module.exports = seedAlertRules;
