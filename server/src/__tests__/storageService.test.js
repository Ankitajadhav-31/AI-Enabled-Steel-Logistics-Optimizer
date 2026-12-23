const {
    calculateStorageCost,
    ageStockLots,
    allocateTonsFIFO,
    applyOverflowPenalties,
    clearCache
} = require('../services/storageService');
const StockLot = require('../models/StockLot');
const PortStorageRate = require('../models/PortStorageRate');
const StoragePenaltyRule = require('../models/StoragePenaltyRule');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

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
    await StockLot.deleteMany({});
    await PortStorageRate.deleteMany({});
    await StoragePenaltyRule.deleteMany({});
    clearCache();
});

describe('Storage Service Tests', () => {

    describe('calculateStorageCost', () => {

        test('should respect free storage days', async () => {
            // Create storage rate with 3 free days
            await PortStorageRate.create({
                portCode: 'TESTPORT',
                storagePerTonPerDayInr: 2.0,
                freeStorageDays: 3,
                overflowPenaltyPerTonPerDayInr: 5.0,
                capacityTons: 100000,
                handlingIncluded: true,
                effectiveFrom: new Date('2024-01-01')
            });

            // Create lot that arrived 5 days ago
            const arrivalDate = new Date();
            arrivalDate.setDate(arrivalDate.getDate() - 5);

            await StockLot.create({
                lotId: 'TEST-LOT-001',
                portCode: 'TESTPORT',
                arrivalAtPort: arrivalDate,
                tons: 10000,
                usedTons: 0,
                qualityGrade: 'PCI-6',
                status: 'AVAILABLE'
            });

            const result = await calculateStorageCost({
                portCode: 'TESTPORT',
                asOfDate: new Date(),
                considerFreeDays: true
            });

            expect(result.success).toBe(true);
            expect(result.lotBreakdown.length).toBe(1);

            const lot = result.lotBreakdown[0];
            expect(lot.ageDays).toBe(5);
            expect(lot.freeDays).toBe(3);
            expect(lot.chargeableDays).toBe(2); // 5 - 3
            expect(lot.storageCostInr).toBe(Math.ceil(2 * 2.0 * 10000)); // 40000
        });

        test('should calculate zero cost within free days', async () => {
            await PortStorageRate.create({
                portCode: 'TESTPORT',
                storagePerTonPerDayInr: 2.0,
                freeStorageDays: 7,
                overflowPenaltyPerTonPerDayInr: 0,
                capacityTons: 100000,
                handlingIncluded: true,
                effectiveFrom: new Date('2024-01-01')
            });

            // Create lot that arrived 3 days ago (within free days)
            const arrivalDate = new Date();
            arrivalDate.setDate(arrivalDate.getDate() - 3);

            await StockLot.create({
                lotId: 'TEST-LOT-002',
                portCode: 'TESTPORT',
                arrivalAtPort: arrivalDate,
                tons: 10000,
                usedTons: 0,
                status: 'AVAILABLE'
            });

            const result = await calculateStorageCost({
                portCode: 'TESTPORT',
                asOfDate: new Date(),
                considerFreeDays: true
            });

            expect(result.summary.baseStorageCostInr).toBe(0);
            expect(result.lotBreakdown[0].chargeableDays).toBe(0);
        });

        test('should calculate cost for multiple lots', async () => {
            await PortStorageRate.create({
                portCode: 'TESTPORT',
                storagePerTonPerDayInr: 2.0,
                freeStorageDays: 3,
                overflowPenaltyPerTonPerDayInr: 0,
                capacityTons: 100000,
                handlingIncluded: true,
                effectiveFrom: new Date('2024-01-01')
            });

            // Lot 1: 10 days old
            const arrival1 = new Date();
            arrival1.setDate(arrival1.getDate() - 10);

            await StockLot.create({
                lotId: 'TEST-LOT-003',
                portCode: 'TESTPORT',
                arrivalAtPort: arrival1,
                tons: 5000,
                usedTons: 0,
                status: 'AVAILABLE'
            });

            // Lot 2: 5 days old
            const arrival2 = new Date();
            arrival2.setDate(arrival2.getDate() - 5);

            await StockLot.create({
                lotId: 'TEST-LOT-004',
                portCode: 'TESTPORT',
                arrivalAtPort: arrival2,
                tons: 8000,
                usedTons: 0,
                status: 'AVAILABLE'
            });

            const result = await calculateStorageCost({
                portCode: 'TESTPORT',
                asOfDate: new Date(),
                considerFreeDays: true
            });

            expect(result.lotBreakdown.length).toBe(2);
            expect(result.summary.totalAvailableTons).toBe(13000);

            // Lot 1: (10-3) * 2.0 * 5000 = 70000
            // Lot 2: (5-3) * 2.0 * 8000 = 32000
            // Total: 102000
            expect(result.summary.baseStorageCostInr).toBeGreaterThan(100000);
        });

        test('should exclude used tons from calculation', async () => {
            await PortStorageRate.create({
                portCode: 'TESTPORT',
                storagePerTonPerDayInr: 2.0,
                freeStorageDays: 0,
                overflowPenaltyPerTonPerDayInr: 0,
                capacityTons: 100000,
                handlingIncluded: true,
                effectiveFrom: new Date('2024-01-01')
            });

            const arrivalDate = new Date();
            arrivalDate.setDate(arrivalDate.getDate() - 5);

            await StockLot.create({
                lotId: 'TEST-LOT-005',
                portCode: 'TESTPORT',
                arrivalAtPort: arrivalDate,
                tons: 10000,
                usedTons: 6000, // 6000 already used
                status: 'ALLOCATED'
            });

            const result = await calculateStorageCost({
                portCode: 'TESTPORT',
                asOfDate: new Date(),
                considerFreeDays: false
            });

            expect(result.lotBreakdown[0].availableTons).toBe(4000);
            // Cost should be for 4000 tons only
            expect(result.lotBreakdown[0].storageCostInr).toBe(Math.ceil(5 * 2.0 * 4000));
        });
    });

    describe('ageStockLots', () => {

        test('should categorize lots into age buckets', async () => {
            const now = new Date();

            // Create lots with different ages
            await StockLot.create([
                {
                    lotId: 'LOT-FRESH',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000), // 3 days
                    tons: 5000,
                    status: 'AVAILABLE'
                },
                {
                    lotId: 'LOT-MEDIUM',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000), // 10 days
                    tons: 8000,
                    status: 'AVAILABLE'
                },
                {
                    lotId: 'LOT-OLD',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000), // 20 days
                    tons: 6000,
                    status: 'AVAILABLE'
                },
                {
                    lotId: 'LOT-CRITICAL',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000), // 35 days
                    tons: 4000,
                    status: 'AVAILABLE'
                }
            ]);

            const agedLots = await ageStockLots('TESTPORT', now);

            expect(agedLots.length).toBe(4);

            const freshLot = agedLots.find(l => l.lotId === 'LOT-FRESH');
            expect(freshLot.ageBucket).toBe('<7');

            const mediumLot = agedLots.find(l => l.lotId === 'LOT-MEDIUM');
            expect(mediumLot.ageBucket).toBe('7-14');

            const oldLot = agedLots.find(l => l.lotId === 'LOT-OLD');
            expect(oldLot.ageBucket).toBe('15-30');

            const criticalLot = agedLots.find(l => l.lotId === 'LOT-CRITICAL');
            expect(criticalLot.ageBucket).toBe('>30');
        });
    });

    describe('allocateTonsFIFO', () => {

        test('should allocate oldest lots first (FIFO)', async () => {
            const now = new Date();

            await StockLot.create([
                {
                    lotId: 'LOT-NEW',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
                    tons: 10000,
                    usedTons: 0,
                    status: 'AVAILABLE'
                },
                {
                    lotId: 'LOT-OLD',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
                    tons: 8000,
                    usedTons: 0,
                    status: 'AVAILABLE'
                }
            ]);

            const result = await allocateTonsFIFO('TESTPORT', 12000, { mode: 'FIFO' });

            expect(result.success).toBe(true);
            expect(result.allocatedTons).toBe(12000);
            expect(result.allocation.length).toBe(2);

            // First allocation should be from oldest lot
            expect(result.allocation[0].lotId).toBe('LOT-OLD');
            expect(result.allocation[0].tonsTaken).toBe(8000);

            // Second allocation from newer lot
            expect(result.allocation[1].lotId).toBe('LOT-NEW');
            expect(result.allocation[1].tonsTaken).toBe(4000);
        });

        test('should allocate newest lots first (LIFO)', async () => {
            const now = new Date();

            await StockLot.create([
                {
                    lotId: 'LOT-NEW',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
                    tons: 10000,
                    usedTons: 0,
                    status: 'AVAILABLE'
                },
                {
                    lotId: 'LOT-OLD',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
                    tons: 8000,
                    usedTons: 0,
                    status: 'AVAILABLE'
                }
            ]);

            const result = await allocateTonsFIFO('TESTPORT', 12000, { mode: 'LIFO' });

            expect(result.success).toBe(true);
            // First allocation should be from newest lot
            expect(result.allocation[0].lotId).toBe('LOT-NEW');
        });

        test('should handle shortfall when insufficient stock', async () => {
            await StockLot.create({
                lotId: 'LOT-SMALL',
                portCode: 'TESTPORT',
                arrivalAtPort: new Date(),
                tons: 5000,
                usedTons: 0,
                status: 'AVAILABLE'
            });

            const result = await allocateTonsFIFO('TESTPORT', 10000, {
                mode: 'FIFO',
                allowPartial: true
            });

            expect(result.success).toBe(true); // Partial allowed
            expect(result.allocatedTons).toBe(5000);
            expect(result.shortfall).toBe(5000);
            expect(result.warnings.length).toBeGreaterThan(0);
        });

        test('should filter by quality grade', async () => {
            await StockLot.create([
                {
                    lotId: 'LOT-PCI6',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(),
                    tons: 10000,
                    qualityGrade: 'PCI-6',
                    status: 'AVAILABLE'
                },
                {
                    lotId: 'LOT-PCI5',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(),
                    tons: 8000,
                    qualityGrade: 'PCI-5',
                    status: 'AVAILABLE'
                }
            ]);

            const result = await allocateTonsFIFO('TESTPORT', 5000, {
                mode: 'FIFO',
                preferQuality: 'PCI-6'
            });

            expect(result.success).toBe(true);
            expect(result.allocation.length).toBe(1);
            expect(result.allocation[0].lotId).toBe('LOT-PCI6');
            expect(result.allocation[0].qualityGrade).toBe('PCI-6');
        });

        test('should respect freshness preference', async () => {
            const now = new Date();

            await StockLot.create([
                {
                    lotId: 'LOT-FRESH',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000), // 5 days
                    tons: 10000,
                    status: 'AVAILABLE'
                },
                {
                    lotId: 'LOT-OLD',
                    portCode: 'TESTPORT',
                    arrivalAtPort: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000), // 20 days
                    tons: 8000,
                    status: 'AVAILABLE'
                }
            ]);

            const result = await allocateTonsFIFO('TESTPORT', 5000, {
                mode: 'FIFO',
                preferFreshDays: 10 // Only use stock under 10 days old
            });

            expect(result.success).toBe(true);
            expect(result.allocation.length).toBe(1);
            expect(result.allocation[0].lotId).toBe('LOT-FRESH');
        });
    });

    describe('applyOverflowPenalties', () => {

        test('should calculate overflow penalty when exceeding capacity', async () => {
            await PortStorageRate.create({
                portCode: 'TESTPORT',
                storagePerTonPerDayInr: 2.0,
                freeStorageDays: 3,
                overflowPenaltyPerTonPerDayInr: 5.0,
                capacityTons: 10000,
                handlingIncluded: true,
                effectiveFrom: new Date('2024-01-01')
            });

            const result = await applyOverflowPenalties({
                portCode: 'TESTPORT',
                asOfDate: new Date(),
                totalTons: 15000, // 5000 over capacity
                baseStorageCost: 50000
            });

            expect(result.totalPenalty).toBeGreaterThan(0);
            expect(result.details.length).toBeGreaterThan(0);

            const baseOverflow = result.details.find(d => d.ruleName === 'Base Overflow Penalty');
            expect(baseOverflow).toBeDefined();
            expect(baseOverflow.overflowTons).toBe(5000);
        });

        test('should apply penalty rules when threshold exceeded', async () => {
            await PortStorageRate.create({
                portCode: 'TESTPORT',
                storagePerTonPerDayInr: 2.0,
                freeStorageDays: 3,
                overflowPenaltyPerTonPerDayInr: 0,
                capacityTons: 20000,
                handlingIncluded: true,
                effectiveFrom: new Date('2024-01-01')
            });

            await StoragePenaltyRule.create({
                name: 'Test Overflow Rule',
                portCode: 'TESTPORT',
                thresholdTons: 15000,
                penaltyType: 'PER_TON_DAY',
                value: 3.0,
                effectiveFrom: new Date('2024-01-01'),
                isActive: true
            });

            const result = await applyOverflowPenalties({
                portCode: 'TESTPORT',
                asOfDate: new Date(),
                totalTons: 18000, // 3000 over threshold
                baseStorageCost: 50000
            });

            expect(result.totalPenalty).toBeGreaterThan(0);
            const ruleDetail = result.details.find(d => d.ruleName === 'Test Overflow Rule');
            expect(ruleDetail).toBeDefined();
            expect(ruleDetail.overflowTons).toBe(3000);
        });

        test('should return zero penalty when within capacity', async () => {
            await PortStorageRate.create({
                portCode: 'TESTPORT',
                storagePerTonPerDayInr: 2.0,
                freeStorageDays: 3,
                overflowPenaltyPerTonPerDayInr: 5.0,
                capacityTons: 20000,
                handlingIncluded: true,
                effectiveFrom: new Date('2024-01-01')
            });

            const result = await applyOverflowPenalties({
                portCode: 'TESTPORT',
                asOfDate: new Date(),
                totalTons: 15000, // Within capacity
                baseStorageCost: 50000
            });

            expect(result.totalPenalty).toBe(0);
            expect(result.details.length).toBe(0);
        });
    });
});
