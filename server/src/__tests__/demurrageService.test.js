const {
    calculateExcessHours,
    computeDemurrageCost,
    computeDetentionCost,
    clearCache
} = require('../services/demurrageService');

describe('Demurrage Service Tests', () => {

    beforeEach(() => {
        clearCache();
    });

    describe('calculateExcessHours', () => {

        test('should calculate waiting and unloading hours correctly', () => {
            const result = calculateExcessHours({
                arrival: new Date('2025-01-01T00:00:00Z'),
                berthStart: new Date('2025-01-01T12:00:00Z'),
                cargoTons: 50000,
                dischargeRateTpd: 10000,
                laytimeHours: 72
            });

            expect(result.waitingHours).toBe(12);
            expect(result.unloadingHours).toBe(120); // (50000/10000) * 24
            expect(result.totalHours).toBe(132);
            expect(result.excessHours).toBe(60); // 132 - 72
        });

        test('should handle zero waiting time', () => {
            const result = calculateExcessHours({
                arrival: new Date('2025-01-01T12:00:00Z'),
                berthStart: new Date('2025-01-01T12:00:00Z'),
                cargoTons: 50000,
                dischargeRateTpd: 10000,
                laytimeHours: 120
            });

            expect(result.waitingHours).toBe(0);
            expect(result.unloadingHours).toBe(120);
            expect(result.excessHours).toBe(0);
        });

        test('should handle berthStart earlier than arrival (warning case)', () => {
            const result = calculateExcessHours({
                arrival: new Date('2025-01-01T12:00:00Z'),
                berthStart: new Date('2025-01-01T06:00:00Z'),
                cargoTons: 50000,
                dischargeRateTpd: 10000,
                laytimeHours: 120
            });

            expect(result.waitingHours).toBe(0); // Should be 0, not negative
            expect(result.unloadingHours).toBe(120);
        });

        test('should use fallback discharge rate when missing', () => {
            const result = calculateExcessHours({
                arrival: new Date('2025-01-01T00:00:00Z'),
                berthStart: new Date('2025-01-01T12:00:00Z'),
                cargoTons: 50000,
                dischargeRateTpd: null,
                laytimeHours: 72
            });

            expect(result.unloadingHours).toBe(120); // (50000/10000) * 24 with fallback
        });

        test('should include weather delay hours', () => {
            const result = calculateExcessHours({
                arrival: new Date('2025-01-01T00:00:00Z'),
                berthStart: new Date('2025-01-01T12:00:00Z'),
                cargoTons: 50000,
                dischargeRateTpd: 10000,
                laytimeHours: 72,
                weatherDelayHours: 10
            });

            expect(result.weatherDelayHours).toBe(10);
            expect(result.totalHours).toBe(142); // 12 + 120 + 10
            expect(result.excessHours).toBe(70); // 142 - 72
        });

        test('should handle zero cargo tons', () => {
            const result = calculateExcessHours({
                arrival: new Date('2025-01-01T00:00:00Z'),
                berthStart: new Date('2025-01-01T12:00:00Z'),
                cargoTons: 0,
                dischargeRateTpd: 10000,
                laytimeHours: 72
            });

            expect(result.unloadingHours).toBe(0);
            expect(result.totalHours).toBe(12);
            expect(result.excessHours).toBe(0); // No excess since total < laytime
        });

        test('should throw error for missing required fields', () => {
            expect(() => {
                calculateExcessHours({
                    arrival: null,
                    berthStart: new Date('2025-01-01T12:00:00Z'),
                    cargoTons: 50000,
                    dischargeRateTpd: 10000,
                    laytimeHours: 72
                });
            }).toThrow();
        });
    });

    describe('computeDemurrageCost', () => {

        test('should calculate demurrage cost correctly', () => {
            const result = computeDemurrageCost({
                excessHours: 48,
                demurrageRateUsdPerDay: 20000
            });

            expect(result.demurrageDays).toBe(2);
            expect(result.demurrageUsd).toBe(40000);
        });

        test('should handle fractional days', () => {
            const result = computeDemurrageCost({
                excessHours: 36,
                demurrageRateUsdPerDay: 18000
            });

            expect(result.demurrageDays).toBe(1.5);
            expect(result.demurrageUsd).toBe(27000);
        });

        test('should handle zero excess hours', () => {
            const result = computeDemurrageCost({
                excessHours: 0,
                demurrageRateUsdPerDay: 20000
            });

            expect(result.demurrageDays).toBe(0);
            expect(result.demurrageUsd).toBe(0);
        });

        test('should throw error for missing demurrage rate', () => {
            expect(() => {
                computeDemurrageCost({
                    excessHours: 48,
                    demurrageRateUsdPerDay: null
                });
            }).toThrow();
        });

        test('should throw error for zero demurrage rate', () => {
            expect(() => {
                computeDemurrageCost({
                    excessHours: 48,
                    demurrageRateUsdPerDay: 0
                });
            }).toThrow();
        });
    });

    describe('computeDetentionCost', () => {

        test('should calculate detention cost correctly', () => {
            const result = computeDetentionCost({
                cargoTons: 50000,
                storageDays: 5,
                freeDays: 2,
                detentionRatePerTonPerDay: 0.35
            });

            expect(result.detentionDays).toBe(3); // 5 - 2
            expect(result.detentionUsd).toBe(52500); // 50000 * 3 * 0.35
        });

        test('should return zero when storage within free days', () => {
            const result = computeDetentionCost({
                cargoTons: 50000,
                storageDays: 2,
                freeDays: 3,
                detentionRatePerTonPerDay: 0.35
            });

            expect(result.detentionDays).toBe(0);
            expect(result.detentionUsd).toBe(0);
        });

        test('should return zero when detention rate is zero', () => {
            const result = computeDetentionCost({
                cargoTons: 50000,
                storageDays: 5,
                freeDays: 2,
                detentionRatePerTonPerDay: 0
            });

            expect(result.detentionDays).toBe(0);
            expect(result.detentionUsd).toBe(0);
        });

        test('should handle zero cargo tons', () => {
            const result = computeDetentionCost({
                cargoTons: 0,
                storageDays: 5,
                freeDays: 2,
                detentionRatePerTonPerDay: 0.35
            });

            expect(result.detentionUsd).toBe(0);
        });
    });

    describe('Integration scenarios', () => {

        test('should calculate complete demurrage scenario', () => {
            // Scenario: Vessel arrives, waits 18 hours, unloads 60,000 tons at 12,000 TPD
            // Laytime: 72 hours, Demurrage: $18,500/day

            const hours = calculateExcessHours({
                arrival: new Date('2025-01-01T00:00:00Z'),
                berthStart: new Date('2025-01-01T18:00:00Z'),
                cargoTons: 60000,
                dischargeRateTpd: 12000,
                laytimeHours: 72
            });

            // Waiting: 18h, Unloading: 120h (5 days), Total: 138h
            expect(hours.waitingHours).toBe(18);
            expect(hours.unloadingHours).toBe(120);
            expect(hours.totalHours).toBe(138);
            expect(hours.excessHours).toBe(66); // 138 - 72

            const cost = computeDemurrageCost({
                excessHours: hours.excessHours,
                demurrageRateUsdPerDay: 18500
            });

            expect(cost.demurrageDays).toBe(2.75);
            expect(cost.demurrageUsd).toBe(50875);
        });

        test('should handle AI prediction impact', () => {
            // Base scenario
            const baseHours = calculateExcessHours({
                arrival: new Date('2025-01-01T00:00:00Z'),
                berthStart: new Date('2025-01-01T12:00:00Z'),
                cargoTons: 50000,
                dischargeRateTpd: 10000,
                laytimeHours: 72
            });

            const baseCost = computeDemurrageCost({
                excessHours: baseHours.excessHours,
                demurrageRateUsdPerDay: 20000
            });

            // With AI prediction adding 6 hours delay
            const aiHours = calculateExcessHours({
                arrival: new Date('2025-01-01T00:00:00Z'),
                berthStart: new Date('2025-01-01T18:00:00Z'), // +6 hours
                cargoTons: 50000,
                dischargeRateTpd: 10000,
                laytimeHours: 72
            });

            const aiCost = computeDemurrageCost({
                excessHours: aiHours.excessHours,
                demurrageRateUsdPerDay: 20000
            });

            const aiImpact = aiCost.demurrageUsd - baseCost.demurrageUsd;
            expect(aiImpact).toBe(5000); // 6 hours / 24 * 20000
        });
    });
});
