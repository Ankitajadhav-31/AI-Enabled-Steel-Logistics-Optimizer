/**
 * Unit Tests for Approval Service
 */

const approvalService = require('../services/approvalService');

// Mock data
const mockPlanSnapshot = {
    planId: 'PLAN-TEST-001',
    vesselCalls: [
        {
            vesselId: 'MV_TEST',
            calls: [
                { portCode: 'PARADIP', callOrder: 1, dischargeTons: 30000 },
                { portCode: 'HALDIA', callOrder: 2, dischargeTons: 20000 }
            ]
        }
    ],
    rakeRequirements: [
        { portCode: 'PARADIP', requiredRakes: 6 },
        { portCode: 'HALDIA', requiredRakes: 4 }
    ]
};

const mockCostBreakdown = {
    totalCostInr: 55000000,
    components: {
        oceanFreightInr: 30000000,
        portHandlingInr: 7000000,
        railwayFreightInr: 12000000,
        demurrageInr: 5000000,
        storageInr: 1000000
    }
};

describe('Approval Service - Policy Engine', () => {
    describe('evaluateExpression', () => {
        it('should evaluate == operator correctly', () => {
            const expr = { lhs: 'value', op: '==', rhs: 10 };
            expect(approvalService.evaluateExpression(expr, { value: 10 })).toBe(true);
            expect(approvalService.evaluateExpression(expr, { value: 5 })).toBe(false);
        });

        it('should evaluate > operator correctly', () => {
            const expr = { lhs: 'costDeltaPercent', op: '>', rhs: 5 };
            expect(approvalService.evaluateExpression(expr, { costDeltaPercent: 10 })).toBe(true);
            expect(approvalService.evaluateExpression(expr, { costDeltaPercent: 3 })).toBe(false);
        });

        it('should evaluate <= operator correctly', () => {
            const expr = { lhs: 'costDeltaPercent', op: '<=', rhs: 5 };
            expect(approvalService.evaluateExpression(expr, { costDeltaPercent: 5 })).toBe(true);
            expect(approvalService.evaluateExpression(expr, { costDeltaPercent: 6 })).toBe(false);
        });

        it('should evaluate AND conditions', () => {
            const expr = {
                lhs: 'costDeltaPercent',
                op: '>',
                rhs: 5,
                and: { lhs: 'costDeltaPercent', op2: '<=', rhs2: 15 }
            };
            expect(approvalService.evaluateExpression(expr, { costDeltaPercent: 10 })).toBe(true);
            expect(approvalService.evaluateExpression(expr, { costDeltaPercent: 3 })).toBe(false);
            expect(approvalService.evaluateExpression(expr, { costDeltaPercent: 20 })).toBe(false);
        });

        it('should handle contains operator', () => {
            const expr = { lhs: 'ports', op: 'contains', rhs: 'HALDIA' };
            expect(approvalService.evaluateExpression(expr, { ports: ['PARADIP', 'HALDIA'] })).toBe(true);
            expect(approvalService.evaluateExpression(expr, { ports: ['PARADIP', 'VIZAG'] })).toBe(false);
        });

        it('should return true for empty expression', () => {
            expect(approvalService.evaluateExpression({}, {})).toBe(true);
            expect(approvalService.evaluateExpression(null, {})).toBe(true);
        });
    });

    describe('extractPolicyContext', () => {
        it('should extract cost delta correctly', () => {
            const context = approvalService.extractPolicyContext(
                mockPlanSnapshot,
                mockCostBreakdown,
                50000000 // baseline
            );

            expect(context.costDeltaInr).toBe(5000000);
            expect(context.costDeltaPercent).toBe(10);
        });

        it('should detect Haldia in vessel calls', () => {
            const context = approvalService.extractPolicyContext(
                mockPlanSnapshot,
                mockCostBreakdown,
                50000000
            );

            expect(context.containsHaldia).toBe(true);
            expect(context.haldiaOrder).toBe(2);
        });

        it('should detect Haldia not in second position', () => {
            const planWithHaldiaFirst = {
                ...mockPlanSnapshot,
                vesselCalls: [{
                    vesselId: 'MV_TEST',
                    calls: [
                        { portCode: 'HALDIA', callOrder: 1, dischargeTons: 20000 },
                        { portCode: 'PARADIP', callOrder: 2, dischargeTons: 30000 }
                    ]
                }]
            };

            const context = approvalService.extractPolicyContext(
                planWithHaldiaFirst,
                mockCostBreakdown,
                50000000
            );

            expect(context.containsHaldia).toBe(true);
            expect(context.haldiaOrder).toBe(1);
        });

        it('should count total rakes', () => {
            const context = approvalService.extractPolicyContext(
                mockPlanSnapshot,
                mockCostBreakdown,
                50000000
            );

            expect(context.totalRakes).toBe(10);
        });

        it('should detect unapproved ports', () => {
            const planWithUnapprovedPort = {
                ...mockPlanSnapshot,
                vesselCalls: [{
                    vesselId: 'MV_TEST',
                    calls: [
                        { portCode: 'UNKNOWN_PORT', callOrder: 1, dischargeTons: 30000 }
                    ]
                }]
            };

            const context = approvalService.extractPolicyContext(
                planWithUnapprovedPort,
                mockCostBreakdown,
                50000000
            );

            expect(context.divertToUnapprovedPort).toBe(true);
        });
    });
});

describe('Approval Service - Threshold Cases', () => {
    describe('Cost Delta Thresholds', () => {
        it('should require single Manager approval for <= 5% cost delta', () => {
            const context = { costDeltaPercent: 3 };
            const expr = { lhs: 'costDeltaPercent', op: '<=', rhs: 5 };

            expect(approvalService.evaluateExpression(expr, context)).toBe(true);
        });

        it('should escalate for 5-15% cost delta', () => {
            const context = { costDeltaPercent: 10 };
            const expr = {
                lhs: 'costDeltaPercent',
                op: '>',
                rhs: 5,
                and: { lhs: 'costDeltaPercent', op2: '<=', rhs2: 15 }
            };

            expect(approvalService.evaluateExpression(expr, context)).toBe(true);
        });

        it('should require SUPER_ADMIN for > 15% cost delta', () => {
            const context = { costDeltaPercent: 20 };
            const expr = { lhs: 'costDeltaPercent', op: '>', rhs: 15 };

            expect(approvalService.evaluateExpression(expr, context)).toBe(true);
        });

        it('should handle negative cost delta (savings)', () => {
            const context = { costDeltaPercent: -5 };
            const expr = { lhs: 'costDeltaPercent', op: '<=', rhs: 5 };

            expect(approvalService.evaluateExpression(expr, context)).toBe(true);
        });
    });

    describe('Haldia Sequence Constraint', () => {
        it('should pass when Haldia is second', () => {
            const context = { containsHaldia: true, haldiaOrder: 2 };
            const expr = {
                lhs: 'containsHaldia',
                op: '==',
                rhs: true,
                and: { lhs: 'haldiaOrder', op2: '!=', rhs2: 2 }
            };

            // This should NOT match (violation) because Haldia IS second
            expect(approvalService.evaluateExpression(expr, context)).toBe(false);
        });

        it('should flag violation when Haldia is not second', () => {
            const context = { containsHaldia: true, haldiaOrder: 1 };
            const expr = {
                lhs: 'containsHaldia',
                op: '==',
                rhs: true,
                and: { lhs: 'haldiaOrder', op2: '!=', rhs2: 2 }
            };

            expect(approvalService.evaluateExpression(expr, context)).toBe(true);
        });

        it('should not flag when Haldia is not in calls', () => {
            const context = { containsHaldia: false, haldiaOrder: 0 };
            const expr = {
                lhs: 'containsHaldia',
                op: '==',
                rhs: true,
                and: { lhs: 'haldiaOrder', op2: '!=', rhs2: 2 }
            };

            expect(approvalService.evaluateExpression(expr, context)).toBe(false);
        });
    });
});

describe('Approval Service - Edge Cases', () => {
    it('should handle zero baseline cost', () => {
        const context = approvalService.extractPolicyContext(
            mockPlanSnapshot,
            mockCostBreakdown,
            0
        );

        expect(context.costDeltaPercent).toBe(0);
    });

    it('should handle missing cost breakdown', () => {
        const context = approvalService.extractPolicyContext(
            mockPlanSnapshot,
            null,
            50000000
        );

        expect(context.costDeltaInr).toBe(0);
        expect(context.costDeltaPercent).toBe(0);
    });

    it('should handle empty vessel calls', () => {
        const emptyPlan = { ...mockPlanSnapshot, vesselCalls: [] };
        const context = approvalService.extractPolicyContext(
            emptyPlan,
            mockCostBreakdown,
            50000000
        );

        expect(context.containsHaldia).toBe(false);
        expect(context.totalVesselCalls).toBe(0);
    });

    it('should handle unknown operator gracefully', () => {
        const expr = { lhs: 'value', op: 'UNKNOWN', rhs: 10 };
        // Should return true (pass) for unknown operators
        expect(approvalService.evaluateExpression(expr, { value: 5 })).toBe(true);
    });
});
