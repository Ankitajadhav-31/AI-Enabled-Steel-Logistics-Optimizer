/**
 * Unit Tests for Contingency Service
 */

const contingencyService = require('../services/contingencyService');
const policyEngine = require('../services/policyEngine');

// Mock data
const mockTriggerEvent = {
    triggerId: 'EVT-TEST-001',
    vesselId: 'MV_TEST_VESSEL',
    voyageNo: 'TV-001',
    currentPort: 'PARADIP',
    plannedNextPort: 'HALDIA',
    eta: '2025-02-15T18:00:00Z',
    reason: 'Test weather event',
    vesselDraftM: 17.5,
    parcelTons: 53000,
    priority: 'HIGH'
};

const mockBaseCostBreakdown = {
    totalCostInr: 150000000,
    components: {
        oceanFreightInr: 80000000,
        portHandlingInr: 18000000,
        railwayFreightInr: 30000000,
        demurrageInr: 12000000,
        storageInr: 3000000,
        otherInr: 500000
    }
};

const mockBasePlan = {
    planId: 'PLAN-TEST-001',
    vesselCalls: [
        { vesselId: 'MV_TEST_VESSEL', portCode: 'HALDIA', eta: '2025-02-15T18:00:00Z' }
    ],
    targetPlant: 'DURGAPUR_PLANT'
};

describe('Contingency Service', () => {
    describe('generateCandidates', () => {
        it('should generate candidates for all types', async () => {
            const candidates = await contingencyService.generateCandidates(
                mockTriggerEvent,
                mockBasePlan,
                {},
                { maxCandidates: 50 }
            );

            expect(candidates).toBeDefined();
            expect(Array.isArray(candidates)).toBe(true);
            expect(candidates.length).toBeGreaterThan(0);

            // Check that we have different types
            const types = [...new Set(candidates.map(c => c.type))];
            expect(types).toContain('WAIT');
            expect(types).toContain('DIVERT');
        });

        it('should assign unique optionIds', async () => {
            const candidates = await contingencyService.generateCandidates(
                mockTriggerEvent,
                mockBasePlan,
                {}
            );

            const ids = candidates.map(c => c.optionId);
            const uniqueIds = [...new Set(ids)];
            expect(ids.length).toBe(uniqueIds.length);
        });

        it('should respect maxCandidates limit', async () => {
            const maxCandidates = 5;
            const candidates = await contingencyService.generateCandidates(
                mockTriggerEvent,
                mockBasePlan,
                {},
                { maxCandidates }
            );

            expect(candidates.length).toBeLessThanOrEqual(maxCandidates);
        });

        it('should generate WAIT candidates with different wait hours', async () => {
            const candidates = await contingencyService.generateCandidates(
                mockTriggerEvent,
                mockBasePlan,
                {}
            );

            const waitCandidates = candidates.filter(c => c.type === 'WAIT');
            expect(waitCandidates.length).toBeGreaterThan(0);

            const waitHours = waitCandidates.map(c => c.params.waitHours);
            expect(waitHours).toContain(6);
            expect(waitHours).toContain(12);
            expect(waitHours).toContain(24);
        });
    });

    describe('estimateCandidateFast', () => {
        it('should compute fast estimate for WAIT candidate', async () => {
            const candidate = {
                type: 'WAIT',
                optionId: 'OPT-TEST-001',
                params: {
                    waitHours: 12,
                    vesselId: mockTriggerEvent.vesselId,
                    originalPort: mockTriggerEvent.plannedNextPort
                }
            };

            const estimate = await contingencyService.estimateCandidateFast(
                candidate,
                mockBaseCostBreakdown,
                mockTriggerEvent
            );

            expect(estimate).toBeDefined();
            expect(estimate.costBreakdown).toBeDefined();
            expect(estimate.costDeltaInr).toBeDefined();
            expect(estimate.etaChange).toBeDefined();
            expect(estimate.etaChange.deltaHours).toBe(12);
            expect(estimate.riskScore).toBeGreaterThanOrEqual(0);
            expect(estimate.riskScore).toBeLessThanOrEqual(1);
        });

        it('should compute fast estimate for DIVERT candidate', async () => {
            const candidate = {
                type: 'DIVERT',
                optionId: 'OPT-TEST-002',
                params: {
                    divertToPort: 'GANGAVARAM',
                    extraSteamingNm: 300,
                    vesselId: mockTriggerEvent.vesselId,
                    originalPort: mockTriggerEvent.plannedNextPort
                }
            };

            const estimate = await contingencyService.estimateCandidateFast(
                candidate,
                mockBaseCostBreakdown,
                mockTriggerEvent
            );

            expect(estimate).toBeDefined();
            expect(estimate.costBreakdown.components.extraSteamingInr).toBeGreaterThan(0);
            expect(estimate.etaChange.deltaHours).toBeGreaterThan(0);
        });

        it('should compute fast estimate for TRANSHIP candidate', async () => {
            const candidate = {
                type: 'TRANSHIP',
                optionId: 'OPT-TEST-003',
                params: {
                    transhipHub: 'GANGAVARAM',
                    lighteringTons: 25000,
                    onwardMode: 'RAIL',
                    vesselId: mockTriggerEvent.vesselId,
                    originalPort: mockTriggerEvent.plannedNextPort
                }
            };

            const estimate = await contingencyService.estimateCandidateFast(
                candidate,
                mockBaseCostBreakdown,
                mockTriggerEvent
            );

            expect(estimate).toBeDefined();
            expect(estimate.costBreakdown.components.transhipInr).toBeGreaterThan(0);
        });
    });

    describe('computeCostDelta', () => {
        it('should compute waterfall steps correctly', () => {
            const { computeCostDelta } = require('../services/sensitivityService');

            const scenarioBreakdown = {
                totalCostInr: 160000000,
                components: {
                    oceanFreightInr: 82000000,
                    portHandlingInr: 20000000,
                    railwayFreightInr: 32000000,
                    demurrageInr: 15000000,
                    storageInr: 3500000,
                    otherInr: 500000
                }
            };

            const waterfall = computeCostDelta(mockBaseCostBreakdown, scenarioBreakdown);

            expect(waterfall).toBeDefined();
            expect(Array.isArray(waterfall)).toBe(true);
            expect(waterfall.length).toBeGreaterThan(0);

            // Check first and last steps
            const firstStep = waterfall[0];
            expect(firstStep.step).toBe('Base total');
            expect(firstStep.base).toBe(mockBaseCostBreakdown.totalCostInr);

            const lastStep = waterfall[waterfall.length - 1];
            expect(lastStep.step).toBe('Scenario total');
            expect(lastStep.scenario).toBe(scenarioBreakdown.totalCostInr);
        });
    });
});

describe('Policy Engine', () => {
    describe('evaluateOption', () => {
        it('should detect draft constraint violations', () => {
            const option = {
                type: 'DIVERT',
                params: {
                    divertToPort: 'HALDIA' // Max draft 9.1m
                }
            };

            const context = {
                vesselDraftM: 17.5,
                portsMaster: [
                    { code: 'HALDIA', maxDraftM: 9.1 }
                ]
            };

            const result = policyEngine.evaluateOption(option, {}, context);

            expect(result.isCompliant).toBe(false);
            expect(result.violations.length).toBeGreaterThan(0);
            expect(result.penalty).toBeGreaterThan(0);
        });

        it('should pass compliant options', () => {
            const option = {
                type: 'DIVERT',
                params: {
                    divertToPort: 'GANGAVARAM' // Max draft 19.0m
                }
            };

            const context = {
                vesselDraftM: 17.5,
                portsMaster: [
                    { code: 'GANGAVARAM', maxDraftM: 19.0 }
                ]
            };

            const result = policyEngine.evaluateOption(option, {}, context);

            expect(result.isCompliant).toBe(true);
            expect(result.violations.length).toBe(0);
        });

        it('should detect must-not-divert violations', () => {
            const option = {
                type: 'DIVERT',
                params: {
                    divertToPort: 'KOLKATA'
                }
            };

            const policy = {
                mustNotDivertTo: ['KOLKATA']
            };

            const result = policyEngine.evaluateOption(option, policy, {});

            expect(result.isCompliant).toBe(false);
            expect(result.violations.some(v => v.includes('must-not-divert'))).toBe(true);
        });
    });

    describe('scoreAndRankCandidates', () => {
        it('should rank candidates by score', () => {
            const candidates = [
                {
                    optionId: 'OPT-1',
                    fastEstimate: { costDeltaInr: 5000000, riskScore: 0.3, etaChange: { deltaHours: 6 } }
                },
                {
                    optionId: 'OPT-2',
                    fastEstimate: { costDeltaInr: -2000000, riskScore: 0.2, etaChange: { deltaHours: 12 } }
                },
                {
                    optionId: 'OPT-3',
                    fastEstimate: { costDeltaInr: 10000000, riskScore: 0.7, etaChange: { deltaHours: 24 } }
                }
            ];

            const ranked = policyEngine.scoreAndRankCandidates(candidates, 150000000);

            expect(ranked.length).toBe(3);
            expect(ranked[0].rank).toBe(1);
            expect(ranked[1].rank).toBe(2);
            expect(ranked[2].rank).toBe(3);

            // Lower cost delta and risk should rank higher
            expect(ranked[0].optionId).toBe('OPT-2');
        });
    });

    describe('getRequiredApprovals', () => {
        it('should return planner approval for small cost delta', () => {
            const approvals = policyEngine.getRequiredApprovals(3000000);

            expect(approvals.length).toBeGreaterThan(0);
            expect(approvals[0].role).toBe('planner');
        });

        it('should return senior-planner approval for medium cost delta', () => {
            const approvals = policyEngine.getRequiredApprovals(15000000);

            expect(approvals.length).toBeGreaterThan(0);
            expect(approvals[0].role).toBe('senior-planner');
        });

        it('should return admin approval for large cost delta', () => {
            const approvals = policyEngine.getRequiredApprovals(50000000);

            expect(approvals.length).toBeGreaterThan(0);
            expect(approvals[0].role).toBe('admin');
        });
    });

    describe('generateImplementationActions', () => {
        it('should generate actions for WAIT option', () => {
            const option = { type: 'WAIT', params: {} };
            const actions = policyEngine.generateImplementationActions(option);

            expect(actions.length).toBeGreaterThan(0);
            expect(actions.some(a => a.action.includes('vessel master'))).toBe(true);
        });

        it('should generate actions for DIVERT option', () => {
            const option = { type: 'DIVERT', params: { divertToPort: 'GANGAVARAM' } };
            const actions = policyEngine.generateImplementationActions(option);

            expect(actions.length).toBeGreaterThan(0);
            expect(actions.some(a => a.action.includes('diversion'))).toBe(true);
            expect(actions.some(a => a.action.includes('rake'))).toBe(true);
        });

        it('should generate actions for TRANSHIP option', () => {
            const option = { type: 'TRANSHIP', params: { transhipHub: 'GANGAVARAM' } };
            const actions = policyEngine.generateImplementationActions(option);

            expect(actions.length).toBeGreaterThan(0);
            expect(actions.some(a => a.action.includes('lightering'))).toBe(true);
        });
    });
});
