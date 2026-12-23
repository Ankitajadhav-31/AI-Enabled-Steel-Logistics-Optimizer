const mongoose = require('mongoose');
const DemurrageRate = require('./src/models/DemurrageRate');
const BerthEvent = require('./src/models/BerthEvent');
const WeatherDelay = require('./src/models/WeatherDelay');

// HARDCODED Atlas URI - Replace with your actual URI
const ATLAS_URI = 'mongodb+srv://Gaurav5327:Gaurav%402005@cluster0.rtags.mongodb.net/Logistics-AI';

const demurrageRates = [
    {
        portCode: 'PARADIP',
        rateUsdPerDay: 18500,
        laytimeHoursDefault: 72,
        freeDays: 3,
        detentionRatePerTonPerDay: 0.34,
        dischargeRateTpd: 12000,
        effectiveFrom: new Date('2024-01-01'),
        notes: 'Standard demurrage rate for Paradip Port'
    },
    {
        portCode: 'HALDIA',
        rateUsdPerDay: 22500,
        laytimeHoursDefault: 60,
        freeDays: 2,
        detentionRatePerTonPerDay: 0.40,
        dischargeRateTpd: 10000,
        effectiveFrom: new Date('2024-01-01'),
        notes: 'Standard demurrage rate for Haldia Port'
    },
    {
        portCode: 'VIZAG',
        rateUsdPerDay: 19500,
        laytimeHoursDefault: 70,
        freeDays: 2,
        detentionRatePerTonPerDay: 0.31,
        dischargeRateTpd: 11000,
        effectiveFrom: new Date('2024-01-01'),
        notes: 'Standard demurrage rate for Visakhapatnam Port'
    },
    {
        portCode: 'GANGAVARAM',
        rateUsdPerDay: 19000,
        laytimeHoursDefault: 72,
        freeDays: 3,
        detentionRatePerTonPerDay: 0.33,
        dischargeRateTpd: 13000,
        effectiveFrom: new Date('2024-01-01'),
        notes: 'Standard demurrage rate for Gangavaram Port'
    }
];

const weatherDelays = [
    {
        portCode: 'PARADIP',
        startTime: new Date('2025-01-06T17:30:00Z'),
        endTime: new Date('2025-01-06T23:00:00Z'),
        severity: 'MEDIUM',
        eventType: 'RAIN',
        source: 'PORT_AUTHORITY',
        description: 'Heavy rainfall affecting discharge operations'
    },
    {
        portCode: 'HALDIA',
        startTime: new Date('2025-01-09T09:20:00Z'),
        endTime: new Date('2025-01-09T14:40:00Z'),
        severity: 'HIGH',
        eventType: 'TIDE',
        source: 'PORT_AUTHORITY',
        description: 'Adverse tidal conditions preventing berthing'
    }
];

async function seedToAtlas() {
    try {
        console.log('Connecting to MongoDB Atlas...');
        console.log('Database:', ATLAS_URI.split('/').pop().split('?')[0]);

        await mongoose.connect(ATLAS_URI);
        console.log('✓ Connected to MongoDB Atlas');
        console.log('✓ Database name:', mongoose.connection.name);

        // Clear existing data
        console.log('\n🗑️  Clearing existing demurrage data...');
        await DemurrageRate.deleteMany({});
        await WeatherDelay.deleteMany({});
        console.log('✓ Cleared existing data');

        // Seed Demurrage Rates
        console.log('\n📊 Seeding Demurrage Rates...');
        const insertedRates = await DemurrageRate.insertMany(demurrageRates);
        console.log(`✓ Inserted ${insertedRates.length} demurrage rates`);

        // Seed Weather Delays
        console.log('\n🌧️  Seeding Weather Delays...');
        const insertedWeather = await WeatherDelay.insertMany(weatherDelays);
        console.log(`✓ Inserted ${insertedWeather.length} weather delays`);

        console.log('\n✅ Atlas Seeding Complete!');
        console.log('═══════════════════════════════════════');
        console.log(`Demurrage Rates: ${insertedRates.length}`);
        console.log(`Weather Delays: ${insertedWeather.length}`);
        console.log('═══════════════════════════════════════');

        // Test data retrieval
        console.log('\n🧪 Testing data retrieval...');
        const testRate = await DemurrageRate.getActiveRate('PARADIP', new Date());
        if (testRate) {
            console.log(`✓ Test successful: Found rate for PARADIP: $${testRate.rateUsdPerDay}/day`);
        } else {
            console.log('❌ Test failed: Could not find PARADIP rate');
        }

        await mongoose.connection.close();
        console.log('\n✓ Database connection closed');

    } catch (error) {
        console.error('❌ Error seeding to Atlas:', error.message);
        process.exit(1);
    }
}

seedToAtlas();
