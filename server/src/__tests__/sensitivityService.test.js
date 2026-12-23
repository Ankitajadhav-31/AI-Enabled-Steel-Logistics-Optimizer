/**
 * Sensitivity Service Unit Tests
 */

const sensitivityService = require('../services/sensitivityService');

describe('expandSweeps', () => {
    test('expands list sweeps correctly', () => {
        const paramSweeps = [
            { paramName: 'ETA_shift_hours', type: 'list', values: [-12, 0, 12] },
            { paramName: 'rake_delta', type: 'list', values: [-1, 0, 1] }
        ];

        const combos = sensitivityService.expandSweeps(paramSweeps, 100);

        expect(combos.length).toBe(9); // 3 x 3
        expect(combos[0]).toHaveProperty('ETA_shift_hours');
        expect(combos[0]).toHaveProperty('rake_delta');
    });

    test('expands range sweeps correctly', () => {
        const paramSweeps = [
            { paramName: 'demurrageMultiplier', type: 'range', min: 0.8, max: 1.2, step: 0.2 }
        ];

        const combos = sensitivityService.expandSweeps(paramSweeps, 100);

        expect(combos.length).toBe(3); // 0.8, 1.0, 1.2
        expect(combos.map(c => c.demurrageMultiplier)).toEqual([0.8, 1.0, 1.2]);
    });

    test('caps scenarios when exceeding maxScenarios', () => {
        const paramSweeps = [
            { paramName: 'p1', type: 'list', values: Array.from({ length: 20 }, (_, i) => i) },
            { paramName: 'p2', type: 'list', values: Array.from({ length: 20 }, (_, i) => i) }
        ];

        const combos = sensitivityService.expandSweeps(paramSweeps, 50);

        expect(combos.length).toBeLessThanOrEqual(50);
    });

    test('handles empty sweeps', () => {
        const combos = sensitivityService.expandSweeps([], 100);
        expect(combos.length).toBe(1); // Single empty combo
    });
});

describe('computeCostDelta', () => {
    test('computes waterfall steps correctly', () => {
        const base = {
            totalCostInr: 100000000,
            components: {
                oceanFreightInr: 50000000,
                portHandlingInr: 20000000,
                railwayFreightInr: 20000000,
                demurrageInr: 10000000
            }
        };

        const scenario = {
            totalCostInr: 105000000,
            components: {
                oceanFreightInr: 51000000,
                portHandlingInr: 21000000,
                railwayFreightInr: 21000000,
                demurrageInr: 12000000
            }
        };

        const waterfall = sensitivityService.computeCostDelta(base, scenario);

        // Should have base total, component steps, and scenario total
        expect(waterfall[0].step).toBe('Base total');
        expect(waterfall[0].base).toBe(100000000);

        // Find demurrage step
        const demurrageStep = waterfall.find(s => s.step === 'Demurrage');
        expect(demurrageStep).toBeDefined();
        expect(demurrageStep.delta).toBe(2000000);

        // Last step should be scenario total
        const lastStep = waterfall[waterfall.length - 1];
        expect(lastStep.step).toBe('Scenario total');
        expect(lastStep.delta).toBe(5000000);
    });

    test('handles zero deltas', () => {
        const base = {
            totalCostInr: 100000000,
            components: { oceanFreightInr: 100000000 }
        };

        const waterfall = sensitivityService.computeCostDelta(base, base);

        const lastStep = waterfall[waterfall.length - 1];
        expect(lastStep.delta).toBe(0);
    });
});

describe('mockOptimizer', () => {
    test('applies ETA shift correctly', () => {
        const baseCost = {
            totalCostInr: 100000000,
            components: {
                oceanFreightInr: 50000000,
                portHandlingInr: 10000000,
                railwayFreightInr: 20000000,
                demurrageInr: 15000000,
                storageInr: 5000000
            },
            perVessel: []
        };

        // Positive ETA shift should increase demurrage
        const resultPositive = sensitivityService.mockOptimizer(baseCost, { ETA_shift_hours: 24 });
        expect(resultPositive.components.demurrageInr).toBeGreaterThan(baseCost.components.demurrageInr);

        // Negative ETA shift should decrease demurrage
        const resultNegative = sensitivityService.mockOptimizer(baseCost, { ETA_shift_hours: -24 });
        expect(resultNegative.components.demurrageInr).toBeLessThan(baseCost.components.demurrageInr);
    });

    test('applies rake delta correctly', () => {
        const baseCost = {
            totalCostInr: 100000000,
            components: {
                oceanFreightInr: 50000000,
                portHandlingInr: 10000000,
                railwayFreightInr: 20000000,
                demurrageInr: 15000000,
                storageInr: 5000000
            },
            perVessel: []
        };

        // Negative rake delta (shortage) should increase costs
        const resultShortage = sensitivityService.mockOptimizer(baseCost, { rake_delta: -2 });
        expect(resultShortage.totalCostInr).toBeGreaterThan(baseCost.totalCostInr);

        // Positive rake delta (surplus) should decrease rail costs
        const resultSurplus = sensitivityService.mockOptimizer(baseCost, { rake_delta: 2 });
        expect(resultSurplus.components.railwayFreightInr).toBeLessThan(baseCost.components.railwayFreightInr);
    });

    test('applies demurrage multiplier correctly', () => {
        const baseCost = {
            totalCostInr: 100000000,
            components: {
                demurrageInr: 10000000
            },
            perVessel: []
        };

        const result = sensitivityService.mockOptimizer(baseCost, { demurrageMultiplier: 1.5 });
        expect(result.components.demurrageInr).toBe(15000000);
    });
});
