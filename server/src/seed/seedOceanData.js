const mongoose = require('mongoose');
const RateOcean = require('../models/RateOcean');
const RouteProfile = require('../models/RouteProfile');
const VesselCharter = require('../models/VesselCharter');
const BunkerPrice = require('../models/BunkerPrice');
const FxRate = require('../models/FxRate');
require('dotenv').config();

// Seed data
const rateOceanData = [
    {
        "loadPortCode": "AUS_HAYPOINT",
        "toPortCode": "PARADIP",
        "freightUsdPerTon": 14.25,
        "freightType": "PER_TON",
        "laneCode": "AUS-IND",
        "effectiveFrom": "2025-01-01"
    },
    {
        "loadPortCode": "AUS_HAYPOINT",
        "toPortCode": "HALDIA",
        "freightUsdPerTon": 15.10,
        "freightType": "PER_TON",
        "laneCode": "AUS-IND",
        "effectiveFrom": "2025-01-01"
    },
    {
        "loadPortCode": "AUS_HAYPOINT",
        "toPortCode": "VIZAG",
        "freightUsdPerTon": 14.55,
        "freightType": "PER_TON",
        "laneCode": "AUS-IND",
        "effectiveFrom": "2025-01-01"
    },
    {
        "loadPortCode": "AUS_HAYPOINT",
        "toPortCode": "GANGAVARAM",
        "freightUsdPerTon": 14.60,
        "freightType": "PER_TON",
        "laneCode": "AUS-IND",
        "effectiveFrom": "2025-01-01"
    }
];

const routeProfileData = [
    {
        "origin": "AUS_HAYPOINT",
        "destination": "PARADIP",
        "distanceNm": 4685,
        "typicalSpeedKts": 12.5,
        "typicalHours": 375,
        "effectiveFrom": "2025-01-01"
    },
    {
        "origin": "AUS_HAYPOINT",
        "destination": "HALDIA",
        "distanceNm": 4732,
        "typicalSpeedKts": 12.5,
        "typicalHours": 379,
        "effectiveFrom": "2025-01-01"
    },
    {
        "origin": "AUS_HAYPOINT",
        "destination": "VIZAG",
        "distanceNm": 4640,
        "typicalSpeedKts": 12.5,
        "typicalHours": 371,
        "effectiveFrom": "2025-01-01"
    },
    {
        "origin": "AUS_HAYPOINT",
        "destination": "GANGAVARAM",
        "distanceNm": 4632,
        "typicalSpeedKts": 12.5,
        "typicalHours": 370,
        "effectiveFrom": "2025-01-01"
    }
];

const vesselCharterData = [
    {
        "vesselType": "CAPE",
        "deadweight": 180000,
        "dailyCharterUsd": 25500,
        "fuelConsumptionTonsPerDay": 55,
        "serviceSpeedKts": 12.5,
        "slowSteamingSpeedKts": 10,
        "effectiveFrom": "2025-01-01"
    },
    {
        "vesselType": "PANAMAX",
        "deadweight": 75000,
        "dailyCharterUsd": 17500,
        "fuelConsumptionTonsPerDay": 32,
        "serviceSpeedKts": 13,
        "slowSteamingSpeedKts": 11,
        "effectiveFrom": "2025-01-01"
    }
];

const bunkerPriceData = [
    {
        "date": "2025-01-10",
        "fuelType": "VLSFO",
        "usdPerTon": 582
    },
    {
        "date": "2025-01-10",
        "fuelType": "HSFO",
        "usdPerTon": 453
    }
];

const fxRateData = [
    {
        "date": "2025-01-10",
        "base": "USD",
        "target": "INR",
        "rate": 83.12
    }
];

async function seedOceanData() {
    try {
        // Connect to MongoDB
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics';
        await mongoose.connect(mongoUri);
        console.log('✓ Connected to MongoDB');

        // Clear existing data (optional - comment out if you want to preserve existing data)
        console.log('\n🗑️  Clearing existing ocean freight data...');
        await RateOcean.deleteMany({});
        await RouteProfile.deleteMany({});
        await VesselCharter.deleteMany({});
        await BunkerPrice.deleteMany({});
        await FxRate.deleteMany({});
        console.log('✓ Cleared existing data');

        // Seed RateOcean
        console.log('\n📊 Seeding Ocean Freight Rates...');
        const rateOceans = await RateOcean.insertMany(rateOceanData);
        console.log(`✓ Inserted ${rateOceans.length} ocean freight rates`);

        // Seed RouteProfile
        console.log('\n🗺️  Seeding Route Profiles...');
        const routeProfiles = await RouteProfile.insertMany(routeProfileData);
        console.log(`✓ Inserted ${routeProfiles.length} route profiles`);

        // Seed VesselCharter
        console.log('\n🚢 Seeding Vessel Charter Rates...');
        const vesselCharters = await VesselCharter.insertMany(vesselCharterData);
        console.log(`✓ Inserted ${vesselCharters.length} vessel charter rates`);

        // Seed BunkerPrice
        console.log('\n⛽ Seeding Bunker Prices...');
        const bunkerPrices = await BunkerPrice.insertMany(bunkerPriceData);
        console.log(`✓ Inserted ${bunkerPrices.length} bunker prices`);

        // Seed FxRate
        console.log('\n💱 Seeding FX Rates...');
        const fxRates = await FxRate.insertMany(fxRateData);
        console.log(`✓ Inserted ${fxRates.length} FX rates`);

        // Summary
        console.log('\n✅ Ocean Freight Data Seeding Complete!');
        console.log('═══════════════════════════════════════');
        console.log(`Ocean Freight Rates: ${rateOceans.length}`);
        console.log(`Route Profiles: ${routeProfiles.length}`);
        console.log(`Vessel Charters: ${vesselCharters.length}`);
        console.log(`Bunker Prices: ${bunkerPrices.length}`);
        console.log(`FX Rates: ${fxRates.length}`);
        console.log('═══════════════════════════════════════\n');

        // Test query
        console.log('🧪 Testing data retrieval...');
        const testRate = await RateOcean.findActiveRate('AUS_HAYPOINT', 'PARADIP', new Date('2025-01-15'));
        if (testRate) {
            console.log(`✓ Test successful: Found rate ${testRate.loadPortCode} → ${testRate.toPortCode}: $${testRate.freightUsdPerTon}/ton`);
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ Seeding error:', error);
        process.exit(1);
    }
}

// Run seeding
if (require.main === module) {
    seedOceanData();
}

module.exports = seedOceanData;
