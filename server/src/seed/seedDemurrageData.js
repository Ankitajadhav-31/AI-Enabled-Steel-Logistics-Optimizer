const mongoose = require('mongoose');
const DemurrageRate = require('../models/DemurrageRate');
const BerthEvent = require('../models/BerthEvent');
const WeatherDelay = require('../models/WeatherDelay');
require('dotenv').config();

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

const berthEvents = [
    {
        vesselId: 'MV_BULK_PACIFIC',
        portCode: 'PARADIP',
        arrivalTime: new Date('2025-01-05T03:30:00Z'),
        anchorageStart: new Date('2025-01-05T03:30:00Z'),
        berthStart: new Date('2025-01-06T11:45:00Z'),
        dischargeCompletedAt: new Date('2025-01-08T01:20:00Z'),
        cargoTons: 53000,
        laytimeHoursApplied: 72,
        status: 'COMPLETED',
        notes: 'Smooth operation, minor weather delay on day 2'
    },
    {
        vesselId: 'MV_IRON_CARRIER',
        portCode: 'HALDIA',
        arrivalTime: new Date('2025-01-10T14:20:00Z'),
        anchorageStart: new Date('2025-01-10T14:20:00Z'),
        berthStart: new Date('2025-01-11T08:00:00Z'),
        dischargeCompletedAt: new Date('2025-01-13T16:30:00Z'),
        cargoTons: 48000,
        laytimeHoursApplied: 60,
        status: 'COMPLETED',
        notes: 'Tidal delay affected berthing schedule'
    },
    {
        vesselId: 'MV_STEEL_VOYAGER',
        portCode: 'VIZAG',
        arrivalTime: new Date('2025-01-15T06:00:00Z'),
        anchorageStart: new Date('2025-01-15T06:00:00Z'),
        berthStart: new Date('2025-01-15T18:30:00Z'),
        dischargeCompletedAt: new Date('2025-01-17T22:00:00Z'),
        cargoTons: 55000,
        laytimeHoursApplied: 70,
        status: 'COMPLETED',
        notes: 'Efficient discharge operation'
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
    },
    {
        portCode: 'VIZAG',
        startTime: new Date('2025-01-12T02:00:00Z'),
        endTime: new Date('2025-01-12T08:30:00Z'),
        severity: 'MEDIUM',
        eventType: 'FOG',
        source: 'WEATHER_API',
        description: 'Dense fog reducing visibility'
    },
    {
        portCode: 'PARADIP',
        startTime: new Date('2025-01-20T10:00:00Z'),
        endTime: new Date('2025-01-20T16:00:00Z'),
        severity: 'LOW',
        eventType: 'WIND',
        source: 'WEATHER_API',
        description: 'Strong winds, operations slowed'
    }
];

async function seedDemurrageData() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics');
        console.log('✓ Connected to MongoDB');

        // Clear existing data
        console.log('🗑️  Clearing existing demurrage data...');
        await DemurrageRate.deleteMany({});
        await BerthEvent.deleteMany({});
        await WeatherDelay.deleteMany({});
        console.log('✓ Cleared existing data');

        // Seed Demurrage Rates
        console.log('📊 Seeding Demurrage Rates...');
        const insertedRates = await DemurrageRate.insertMany(demurrageRates);
        console.log(`✓ Inserted ${insertedRates.length} demurrage rates`);

        // Seed Berth Events (need a user ID - using placeholder)
        console.log('🚢 Seeding Berth Events...');
        // Note: In production, these would have actual user IDs
        const eventsWithUser = berthEvents.map(event => ({
            ...event,
            recordedBy: new mongoose.Types.ObjectId() // Placeholder
        }));
        const insertedEvents = await BerthEvent.insertMany(eventsWithUser);
        console.log(`✓ Inserted ${insertedEvents.length} berth events`);

        // Seed Weather Delays
        console.log('🌧️  Seeding Weather Delays...');
        const insertedWeather = await WeatherDelay.insertMany(weatherDelays);
        console.log(`✓ Inserted ${insertedWeather.length} weather delays`);

        console.log('\n✅ Demurrage Data Seeding Complete!');
        console.log('═══════════════════════════════════════');
        console.log(`Demurrage Rates: ${insertedRates.length}`);
        console.log(`Berth Events: ${insertedEvents.length}`);
        console.log(`Weather Delays: ${insertedWeather.length}`);
        console.log('═══════════════════════════════════════');

        // Test data retrieval
        console.log('\n🧪 Testing data retrieval...');
        const testRate = await DemurrageRate.getActiveRate('PARADIP', new Date());
        if (testRate) {
            console.log(`✓ Test successful: Found rate for PARADIP: $${testRate.rateUsdPerDay}/day`);
        }

        await mongoose.connection.close();
        console.log('\n✓ Database connection closed');

    } catch (error) {
        console.error('❌ Error seeding demurrage data:', error);
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    seedDemurrageData();
}

module.exports = seedDemurrageData;
