/**
 * Seed Mapping Profiles
 * 
 * Creates default mapping profiles for common import scenarios
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const MappingProfile = require('../models/MappingProfile');

const profiles = [
    {
        profileId: 'PROF-STOCKLOT-CSV',
        name: 'Stock Lot CSV Import',
        sourceType: 'CSV',
        targetModel: 'StockLot',
        columnMap: new Map([
            ['Lot ID', 'lotId'],
            ['Port Code', 'portCode'],
            ['Arrival Date', 'arrivalAtPort'],
            ['Tons', 'tons'],
            ['Grade', 'gradeCode'],
            ['Supplier', 'supplier'],
            ['Vessel', 'vesselId'],
            ['Ash %', 'ash_pct'],
            ['CV (kcal/kg)', 'cv_kcal_kg'],
            ['Sulfur %', 'sulfur_pct'],
            ['Moisture %', 'moisture_pct']
        ]),
        transforms: new Map([
            ['arrivalAtPort', {
                type: 'date',
                format: 'YYYY-MM-DD'
            }],
            ['tons', {
                type: 'number',
                options: { decimals: 0 }
            }],
            ['portCode', {
                type: 'string',
                options: { case: 'upper' }
            }],
            ['gradeCode', {
                type: 'string',
                options: { case: 'upper', normalizeGrade: true }
            }],
            ['ash_pct', {
                type: 'number',
                options: { decimals: 2 }
            }],
            ['cv_kcal_kg', {
                type: 'number',
                options: { decimals: 0 }
            }],
            ['sulfur_pct', {
                type: 'number',
                options: { decimals: 2 }
            }],
            ['moisture_pct', {
                type: 'number',
                options: { decimals: 2 }
            }]
        ]),
        validationRules: new Map([
            ['lotId', {
                required: true,
                type: 'string'
            }],
            ['portCode', {
                required: true,
                type: 'string',
                pattern: '^[A-Z_]+$'
            }],
            ['arrivalAtPort', {
                required: true,
                type: 'string'
            }],
            ['tons', {
                required: true,
                type: 'number',
                min: 0
            }]
        ]),
        dedupeStrategy: 'SKIP',
        dedupeFields: ['lotId'],
        active: true,
        notes: 'Standard mapping for stock lot CSV imports with quality attributes',
        createdBy: new mongoose.Types.ObjectId('000000000000000000000000')
    },
    {
        profileId: 'PROF-SAP-BATCH',
        name: 'SAP Material Batch Import',
        sourceType: 'SAP_ODATA',
        targetModel: 'StockLot',
        columnMap: new Map([
            ['MaterialCode', 'gradeCode'],
            ['BatchNumber', 'lotId'],
            ['StorageLocation', 'portCode'],
            ['BatchDate', 'arrivalAtPort'],
            ['QuantityTons', 'tons'],
            ['SupplierBatchRef', 'supplier'],
            ['SAPDocRef', 'externalId']
        ]),
        transforms: new Map([
            ['arrivalAtPort', {
                type: 'date'
            }],
            ['tons', {
                type: 'number'
            }],
            ['portCode', {
                type: 'string',
                options: { case: 'upper' }
            }],
            ['gradeCode', {
                type: 'string',
                options: { normalizeGrade: true }
            }]
        ]),
        validationRules: new Map([
            ['lotId', {
                required: true,
                type: 'string'
            }],
            ['gradeCode', {
                required: true,
                type: 'string'
            }],
            ['tons', {
                required: true,
                type: 'number',
                min: 0
            }]
        ]),
        dedupeStrategy: 'UPDATE',
        dedupeFields: ['externalId'],
        active: true,
        notes: 'Mapping for SAP material batch OData pulls',
        createdBy: new mongoose.Types.ObjectId('000000000000000000000000')
    },
    {
        profileId: 'PROF-STOCK-SNAPSHOT',
        name: 'Historical Stock Snapshot',
        sourceType: 'XLSX',
        targetModel: 'StockLot',
        columnMap: new Map([
            ['lotId', 'lotId'],
            ['portCode', 'portCode'],
            ['tons', 'tons'],
            ['grade', 'gradeCode'],
            ['arrivalAtPort', 'arrivalAtPort']
        ]),
        transforms: new Map([
            ['arrivalAtPort', {
                type: 'date'
            }],
            ['tons', {
                type: 'number'
            }],
            ['portCode', {
                type: 'string',
                options: { case: 'upper' }
            }],
            ['gradeCode', {
                type: 'string',
                options: { normalizeGrade: true }
            }]
        ]),
        validationRules: new Map([
            ['lotId', {
                required: true,
                type: 'string'
            }],
            ['portCode', {
                required: true,
                type: 'string'
            }],
            ['tons', {
                required: true,
                type: 'number',
                min: 0
            }]
        ]),
        dedupeStrategy: 'SKIP',
        dedupeFields: ['lotId'],
        active: true,
        notes: 'For importing historical stock snapshots from Excel',
        createdBy: new mongoose.Types.ObjectId('000000000000000000000000')
    }
];

async function seedMappingProfiles() {
    try {
        const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/logistics-db';
        console.log('Connecting to:', dbUri.includes('mongodb+srv') ? 'MongoDB Atlas' : 'Local MongoDB');

        await mongoose.connect(dbUri);
        console.log('📦 Connected to MongoDB\n');

        console.log('Seeding mapping profiles...\n');

        for (const profile of profiles) {
            await MappingProfile.findOneAndUpdate(
                { profileId: profile.profileId },
                profile,
                { upsert: true, new: true }
            );
            console.log(`✅ Upserted profile: ${profile.name}`);
        }

        console.log('\n✨ Mapping profiles seeded successfully!');
        console.log(`\nTotal profiles: ${profiles.length}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding profiles:', error);
        process.exit(1);
    }
}

seedMappingProfiles();
