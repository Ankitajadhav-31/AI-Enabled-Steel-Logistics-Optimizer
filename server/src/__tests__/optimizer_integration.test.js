/**
 * Optimizer Integration Tests
 */

const { optimizePlan } = require('../services/optimizer/optimizerOrchestrator');
const { runOptimizer } = require('../services/optimizer/optimizerAdapter');
const { validateAll } = require('../services/optimizer/planValidators');

// Mock data
const validPlanSnapshot = {
    planId: 'TEST-PLAN-001',
    vesselCalls: [
        {
            vesselId: 'MV_TEST_01',
            eta: '2025-03-01T00:00:00Z',
            draftM: 8.5, // Within Haldia's 9.1m limit
            calls: [
                { portCode: 'PARADIP', callOrder: 1, dischargeTons: 30000 },
                { portCode: 'HALDIA', callOrder: 2, dischargeTons: 20000 }
            ]
        }
    ],
    rakeRequirements: [
        { portCode: 'PARADIP', requiredRakes: 5 },
        { portCode: 'HALDIA', requiredRakes: 3 }
    ]
};

const invalidPlanSnapshot = {
    planId: 'TEST-PLAN-002',
    vesselCalls: [
        {
            vesselId: 'MV_TEST_02',
            eta: '2025-03-01T00:00:00Z',
            calls: [
                { portCode: 'HALDIA', callOrder: 1, dischargeTons: 20000 }, // INVALID: Haldia first
                { portCode: 'PARADIP', callOrder: 2, dischargeTons: 30000 }
            ]
        }
    ]
};

describe('Optimizer Integration Tests', () => {

    describe('Plan Validators', () => {

        test('should validate correct sequential discharge', () => {
            const result = validateAll(validPlanSnapshot, {
                maxPortCallsPerVessel: 5,
                rakeSnapshot: {
                    'PARADIP': { availableRakes: 10 },
                    'HALDIA': { availableRakes: 10 }
                },
                portMasterData: {
                    'PARADIP': { maxDraftM: 18.5 },
                    'HALDIA': { maxDraftM: 9.1 }
                }
            });

            expect(result.valid).toBe(true);
            expect(result.violations).toHaveLength(0);
        });

        test('should detect Haldia sequence violation', () => {
            const result = validateAll(invalidPlanSnapshot, {
                maxPortCallsPerVessel: 5
            });

            expect(result.valid).toBe(false);
            expect(result.violations.length).toBeGreaterThan(0);

            const sequenceViolation = result.violations.find(v => v.type === 'SEQUENCE_VIOLATION');
            expect(sequenceViolation).toBeDefined();
            expect(sequenceViolation.portCode).toBe('HALDIA');
            expect(sequenceViolation.remediation).toContain('second');
        });

        test('should detect max port calls violation', () => {
            const planWithManyCalls = {
                vesselCalls: [{
                    vesselId: 'MV_TEST',
                    calls: [
                        { portCode: 'PORT1', callOrder: 1 },
                        { portCode: 'PORT2', callOrder: 2 },
                        { portCode: 'PORT3', callOrder: 3 },
                        { portCode: 'PORT4', callOrder: 4 },
                        { portCode: 'PORT5', callOrder: 5 },
                        { portCode: 'PORT6', callOrder: 6 } // Exceeds limit
                    ]
                }]
            };

            const result = validateAll(planWithManyCalls, {
                maxPortCallsPerVessel: 5
            });

            expect(result.valid).toBe(false);
            const maxCallsViolation = result.violations.find(v => v.type === 'MAX_CALLS_EXCEEDED');
            expect(maxCallsViolation).toBeDefined();
        });

        test('should detect rake shortage', () => {
            const rakeSnapshot = {
                'PARADIP': { availableRakes: 3 }, // Need 5, only 3 available
                'HALDIA': { availableRakes: 5 }
            };

            const result = validateAll(validPlanSnapshot, {
                rakeSnapshot
            });

            expect(result.valid).toBe(false);
            const rakeViolation = result.violations.find(v => v.type === 'RAKE_SHORTAGE');
            expect(rakeViolation).toBeDefined();
            expect(rakeViolation.portCode).toBe('PARADIP');
        });
    });

    describe('Optimizer Adapter', () => {

        test('should run optimizer in FAST mode', async () => {
            const input = {
                planSnapshot: validPlanSnapshot,
                constraints: {
                    haldiaSequenceRequired: true,
                    maxPortCallsPerVessel: 5
                },
                costParameters: {
                    exchangeRateUsdToInr: 83.5,
                    demurrageRatePerDayUsd: 18000
                },
                dynamicInputs: {},
                mode: 'fast'
            };

            const result = await runOptimizer(input);

            expect(result.status).toBe('OK');
            expect(result.totalCostInr).toBeGreaterThan(0);
            expect(result.components).toBeDefined();
            expect(result.mode).toBe('fast');
        }, 30000); // 30 second timeout

        test('should return INFEASIBLE for invalid plan', async () => {
            const input = {
                planSnapshot: invalidPlanSnapshot,
                constraints: {
                    haldiaSequenceRequired: true
                },
                costParameters: {},
                dynamicInputs: {},
                mode: 'fast'
            };

            const result = await runOptimizer(input);

            expect(result.status).toBe('INFEASIBLE');
            expect(result.feasibilityReasons.length).toBeGreaterThan(0);

            const sequenceReason = result.feasibilityReasons.find(r => r.type === 'SEQUENCE_VIOLATION');
            expect(sequenceReason).toBeDefined();
        }, 30000);

        test('should run optimizer in FULL mode', async () => {
            const input = {
                planSnapshot: validPlanSnapshot,
                constraints: {
                    haldiaSequenceRequired: true
                },
                costParameters: {
                    exchangeRateUsdToInr: 83.5,
                    demurrageRatePerDayUsd: 18000
                },
                dynamicInputs: {},
                mode: 'full'
            };

            const result = await runOptimizer(input);

            expect(result.status).toBe('OK');
            expect(result.totalCostInr).toBeGreaterThan(0);
            expect(result.mode).toBe('full');
            expect(result.perVessel).toBeDefined();
            expect(result.perVessel.length).toBeGreaterThan(0);
        }, 30000);
    });

    describe('Orchestrator', () => {

        test('should run fast mode optimization', async () => {
            const result = await optimizePlan(validPlanSnapshot, {
                mode: 'fast',
                constraints: {
                    haldiaSequenceRequired: true
                },
                userId: 'test-user',
                userRole: 'PLANNER'
            });

            expect(result.status).toBe('OK');
            expect(result.totalCostInr).toBeGreaterThan(0);
        }, 30000);

        test('should generate and score candidates', async () => {
            const result = await optimizePlan(validPlanSnapshot, {
                mode: 'full',
                topK: 5,
                constraints: {
                    haldiaSequenceRequired: true
                },
                userId: 'test-user',
                userRole: 'PLANNER'
            });

            expect(result.status).toBe('OK');
            expect(result.candidates).toBeDefined();
            expect(result.candidates.length).toBeGreaterThan(0);
            expect(result.bestPlan).toBeDefined();
            expect(result.bestPlan.totalCostInr).toBeGreaterThan(0);
        }, 60000); // 60 second timeout for full optimization

        test('should reject invalid plan at validation stage', async () => {
            const result = await optimizePlan(invalidPlanSnapshot, {
                mode: 'fast',
                constraints: {
                    haldiaSequenceRequired: true
                },
                userId: 'test-user',
                userRole: 'PLANNER'
            });

            expect(result.status).toBe('INFEASIBLE');
            expect(result.feasibilityReasons).toBeDefined();
            expect(result.feasibilityReasons.length).toBeGreaterThan(0);
        }, 30000);
    });

    describe('Cost Components', () => {

        test('should include all cost components', async () => {
            const input = {
                planSnapshot: validPlanSnapshot,
                constraints: {},
                costParameters: {
                    exchangeRateUsdToInr: 83.5,
                    demurrageRatePerDayUsd: 18000
                },
                dynamicInputs: {},
                mode: 'full'
            };

            const result = await runOptimizer(input);

            expect(result.components).toBeDefined();
            expect(result.components.oceanFreightInr).toBeGreaterThan(0);
            expect(result.components.portHandlingInr).toBeGreaterThan(0);
            expect(result.components.railwayFreightInr).toBeGreaterThan(0);
            expect(result.components.demurrageInr).toBeGreaterThan(0);
        }, 30000);

        test('should provide per-vessel breakdown', async () => {
            const input = {
                planSnapshot: validPlanSnapshot,
                constraints: {},
                costParameters: {
                    exchangeRateUsdToInr: 83.5
                },
                dynamicInputs: {},
                mode: 'full'
            };

            const result = await runOptimizer(input);

            expect(result.perVessel).toBeDefined();
            expect(result.perVessel.length).toBe(1);
            expect(result.perVessel[0].vesselId).toBe('MV_TEST_01');
            expect(result.perVessel[0].totalInr).toBeGreaterThan(0);
        }, 30000);
    });
});

// Run tests if called directly
if (require.main === module) {
    console.log('Running optimizer integration tests...');
    console.log('Note: These tests require Python optimizer to be available');
    console.log('Run with: npm test -- optimizer_integration.test.js');
}
