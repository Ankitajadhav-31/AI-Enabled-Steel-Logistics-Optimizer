const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { oceanFreightEstimate, getRouteDistance, clearCache } = require('../services/costService.ocean');
const RateOcean = require('../models/RateOcean');
const RouteProfile = require('../models/RouteProfile');
const VesselCharter = require('../models/VesselCharter');
const BunkerPrice = require('../models/BunkerPrice');
const FxRate = require('../models/FxRate');

let mongoServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    await mongoose.connect(mongoUri);
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

beforeEach(async () => {
    // Clear all collections
    await RateOcean.deleteMany({});
    await RouteProfile.deleteMany({});
    await VesselCharter.deleteMany({});
    await BunkerPrice.deleteMany({});
    await FxRate.deleteMany({});
    clearCache();
});

describe('Ocean Freight Estimate', () => {

    test('should calculate basic ocean freight with all data available', async () => {
        // Seed test data
        await RateOcean.create({
            loadPortCode: 'AUS_HAYPOINT',
            toPortCode: 'PARADIP',
            freightUsdPerTon: 14.25,
            freightType: 'PER_TON',
            effectiveFrom: new Date('2025-01-01')
        });

        await RouteProfile.create({
            origin: 'AUS_HAYPOINT',
            destination: 'PARADIP',
            distanceNm: 4685,
            typicalSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await VesselCharter.create({
            vesselType: 'CAPE',
            deadweight: 180000,
            dailyCharterUsd: 25500,
            fuelConsumptionTonsPerDay: 55,
            serviceSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await BunkerPrice.create({
            date: new Date('2025-01-10'),
            fuelType: 'VLSFO',
            usdPerTon: 582
        });

        await FxRate.create({
            date: new Date('2025-01-10'),
            base: 'USD',
            target: 'INR',
            rate: 83.12
        });

        // Test estimation
        const result = await oceanFreightEstimate({
            loadPortCode: 'AUS_HAYPOINT',
            dischargePortCode: 'PARADIP',
            tons: 100000,
            vesselType: 'CAPE',
            useDate: new Date('2025-01-15')
        });

        // Assertions
        expect(result).toBeDefined();
        expect(result.usd).toBeGreaterThan(0);
        expect(result.inr).toBeGreaterThan(0);
        expect(result.breakdown).toBeDefined();
        expect(result.breakdown.baseFreightUsd).toBe(14.25 * 100000); // 1,425,000
        expect(result.breakdown.totalUsd).toBeGreaterThan(result.breakdown.baseFreightUsd);
        expect(result.breakdown.distanceNm).toBe(4685);
        expect(result.breakdown.steamingDays).toBeGreaterThan(0);
        expect(result.breakdown.bunkerCostUsd).toBeGreaterThan(0);
        expect(result.breakdown.charterCostUsd).toBeGreaterThan(0);
    });

    test('should handle zero tons without division by zero', async () => {
        await VesselCharter.create({
            vesselType: 'CAPE',
            deadweight: 180000,
            dailyCharterUsd: 25500,
            fuelConsumptionTonsPerDay: 55,
            serviceSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await RouteProfile.create({
            origin: 'AUS_HAYPOINT',
            destination: 'PARADIP',
            distanceNm: 4685,
            typicalSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        const result = await oceanFreightEstimate({
            loadPortCode: 'AUS_HAYPOINT',
            dischargePortCode: 'PARADIP',
            tons: 0,
            vesselType: 'CAPE',
            useDate: new Date('2025-01-15')
        });

        expect(result).toBeDefined();
        expect(result.usd).toBeGreaterThanOrEqual(0);
        expect(result.breakdown.baseFreightUsd).toBe(0);
    });

    test('should increase cost with extraDeviationNm', async () => {
        // Seed minimal data
        await VesselCharter.create({
            vesselType: 'CAPE',
            deadweight: 180000,
            dailyCharterUsd: 25500,
            fuelConsumptionTonsPerDay: 55,
            serviceSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await RouteProfile.create({
            origin: 'AUS_HAYPOINT',
            destination: 'PARADIP',
            distanceNm: 4685,
            typicalSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await BunkerPrice.create({
            date: new Date('2025-01-10'),
            fuelType: 'VLSFO',
            usdPerTon: 582
        });

        // Test without deviation
        const resultNoDeviation = await oceanFreightEstimate({
            loadPortCode: 'AUS_HAYPOINT',
            dischargePortCode: 'PARADIP',
            tons: 100000,
            vesselType: 'CAPE',
            extraDeviationNm: 0,
            useDate: new Date('2025-01-15')
        });

        // Test with deviation
        const resultWithDeviation = await oceanFreightEstimate({
            loadPortCode: 'AUS_HAYPOINT',
            dischargePortCode: 'PARADIP',
            tons: 100000,
            vesselType: 'CAPE',
            extraDeviationNm: 500,
            useDate: new Date('2025-01-15')
        });

        expect(resultWithDeviation.usd).toBeGreaterThan(resultNoDeviation.usd);
        expect(resultWithDeviation.breakdown.totalDistanceNm).toBe(4685 + 500);
        expect(resultWithDeviation.breakdown.steamingDays).toBeGreaterThan(resultNoDeviation.breakdown.steamingDays);
    });

    test('should handle missing rate ocean with warning', async () => {
        await VesselCharter.create({
            vesselType: 'CAPE',
            deadweight: 180000,
            dailyCharterUsd: 25500,
            fuelConsumptionTonsPerDay: 55,
            serviceSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await RouteProfile.create({
            origin: 'AUS_HAYPOINT',
            destination: 'PARADIP',
            distanceNm: 4685,
            typicalSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        const result = await oceanFreightEstimate({
            loadPortCode: 'AUS_HAYPOINT',
            dischargePortCode: 'PARADIP',
            tons: 100000,
            vesselType: 'CAPE',
            useDate: new Date('2025-01-15')
        });

        expect(result.warnings).toBeDefined();
        expect(result.warnings.length).toBeGreaterThan(0);
        expect(result.warnings.some(w => w.includes('No ocean freight rate'))).toBe(true);
        expect(result.breakdown.baseFreightUsd).toBe(0);
    });

    test('should handle missing bunker price with warning', async () => {
        await RateOcean.create({
            loadPortCode: 'AUS_HAYPOINT',
            toPortCode: 'PARADIP',
            freightUsdPerTon: 14.25,
            freightType: 'PER_TON',
            effectiveFrom: new Date('2025-01-01')
        });

        await VesselCharter.create({
            vesselType: 'CAPE',
            deadweight: 180000,
            dailyCharterUsd: 25500,
            fuelConsumptionTonsPerDay: 55,
            serviceSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await RouteProfile.create({
            origin: 'AUS_HAYPOINT',
            destination: 'PARADIP',
            distanceNm: 4685,
            typicalSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        const result = await oceanFreightEstimate({
            loadPortCode: 'AUS_HAYPOINT',
            dischargePortCode: 'PARADIP',
            tons: 100000,
            vesselType: 'CAPE',
            useDate: new Date('2025-01-15')
        });

        expect(result.warnings).toBeDefined();
        expect(result.warnings.some(w => w.includes('No bunker price'))).toBe(true);
        expect(result.breakdown.bunkerUsdPerTon).toBe(0);
    });

    test('should throw error for missing vessel charter', async () => {
        await expect(
            oceanFreightEstimate({
                loadPortCode: 'AUS_HAYPOINT',
                dischargePortCode: 'PARADIP',
                tons: 100000,
                vesselType: 'NONEXISTENT',
                useDate: new Date('2025-01-15')
            })
        ).rejects.toThrow('No vessel charter profile found');
    });

    test('should use cache for repeated queries', async () => {
        await VesselCharter.create({
            vesselType: 'CAPE',
            deadweight: 180000,
            dailyCharterUsd: 25500,
            fuelConsumptionTonsPerDay: 55,
            serviceSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        await RouteProfile.create({
            origin: 'AUS_HAYPOINT',
            destination: 'PARADIP',
            distanceNm: 4685,
            typicalSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        const params = {
            loadPortCode: 'AUS_HAYPOINT',
            dischargePortCode: 'PARADIP',
            tons: 100000,
            vesselType: 'CAPE',
            useDate: new Date('2025-01-15')
        };

        // First call
        const result1 = await oceanFreightEstimate(params);
        expect(result1.fromCache).toBeUndefined();

        // Second call should be from cache
        const result2 = await oceanFreightEstimate(params);
        expect(result2.fromCache).toBe(true);
        expect(result2.usd).toBe(result1.usd);
    });
});

describe('Get Route Distance', () => {

    test('should return route profile when available', async () => {
        await RouteProfile.create({
            origin: 'AUS_HAYPOINT',
            destination: 'PARADIP',
            distanceNm: 4685,
            typicalSpeedKts: 12.5,
            effectiveFrom: new Date('2025-01-01')
        });

        const result = await getRouteDistance('AUS_HAYPOINT', 'PARADIP', new Date('2025-01-15'));

        expect(result).toBeDefined();
        expect(result.distanceNm).toBe(4685);
        expect(result.typicalSpeedKts).toBe(12.5);
        expect(result.source).toBe('route_profile');
    });

    test('should throw error when no route data available', async () => {
        await expect(
            getRouteDistance('UNKNOWN1', 'UNKNOWN2', new Date('2025-01-15'))
        ).rejects.toThrow('No route information available');
    });
});
