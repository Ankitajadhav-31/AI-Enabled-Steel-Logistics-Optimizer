/**
 * Seed Reconciliation Data
 */

const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

const ExecutionRecord = require('../models/ExecutionRecord');
const DemurrageInvoice = require('../models/DemurrageInvoice');
const PlanVersion = require('../models/PlanVersion');
const ReconcileConfig = require('../models/ReconcileConfig');

async function seedReconciliation() {
    try {
        console.log('Seeding reconciliation data...');

        // Load seed files
        const seedPath = path.join(__dirname, '../seed-data/reconciliation');

        // Seed Plan Version
        const planVersionData = JSON.parse(
            fs.readFileSync(path.join(seedPath, 'plan_version_sample.json'), 'utf8')
        );

        await PlanVersion.findOneAndUpdate(
            { versionId: planVersionData.versionId },
            planVersionData,
            { upsert: true, new: true }
        );
        console.log('✓ Plan version seeded');

        // Seed Execution Records
        const executionRecords = JSON.parse(
            fs.readFileSync(path.join(seedPath, 'execution_records_sample.json'), 'utf8')
        );

        for (const record of executionRecords) {
            await ExecutionRecord.findOneAndUpdate(
                { recordId: record.recordId },
                record,
                { upsert: true, new: true }
            );
        }
        console.log(`✓ ${executionRecords.length} execution records seeded`);

        // Seed Demurrage Invoices
        const invoices = JSON.parse(
            fs.readFileSync(path.join(seedPath, 'demurrage_invoices_sample.json'), 'utf8')
        );

        for (const invoice of invoices) {
            await DemurrageInvoice.findOneAndUpdate(
                { invoiceId: invoice.invoiceId },
                invoice,
                { upsert: true, new: true }
            );
        }
        console.log(`✓ ${invoices.length} demurrage invoices seeded`);

        // Seed Default Config
        await ReconcileConfig.findOneAndUpdate(
            { configId: 'DEFAULT' },
            {
                configId: 'DEFAULT',
                thresholds: {
                    etaDriftHours: 8,
                    dischargeRateVariancePct: 20,
                    tonDeltaPct: 5,
                    costDeltaAlertPct: 50,
                    matchWindowHours: 48
                },
                demurrageRates: {
                    defaultRatePerDayInr: 500000,
                    freeDays: 3
                },
                retention: {
                    executionRecordsDays: 730,
                    reportsDays: 2555
                },
                active: true
            },
            { upsert: true, new: true }
        );
        console.log('✓ Reconcile config seeded');

        console.log('\\n✓ Reconciliation data seeded successfully!');
        return true;
    } catch (error) {
        console.error('Error seeding reconciliation data:', error);
        throw error;
    }
}

// Run if called directly
if (require.main === module) {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/haldia';

    mongoose.connect(mongoUri)
        .then(() => {
            console.log('Connected to MongoDB');
            return seedReconciliation();
        })
        .then(() => {
            console.log('Seeding complete');
            process.exit(0);
        })
        .catch(error => {
            console.error('Seeding failed:', error);
            process.exit(1);
        });
}

module.exports = seedReconciliation;
