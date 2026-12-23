/**
 * Sequence Rule Engine Tests
 * 
 * Tests for Haldia sequencing and lightering validation
 */

const sequenceRuleEngine = require('../services/sequenceRuleEngine');
const SequenceRule = require('../models/SequenceRule');
const LighteringRule = require('../models/LighteringRule');

// Mock the models
jest.mock('../models/SequenceRule');
jest.mock('../models/LighteringRule');
jest.mock('../models/PortHydrography');
jest.mock('../models/OverrideRequest');

describe('Sequence Rule Engine', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        sequenceRuleEngine.clearCache();
    });

    describe('validateHaldiaSequence', () => {
        it('should pass validation when Haldia is at position 2', async () => {
            // Mock sequence rule
            SequenceRule.getActiveRules = jest.fn().mockResolvedValue([{
                sequenceId: 'SEQ-HAL-SECOND-001',
                portCode: 'HALDIA',
                requiredPosition: 2,
                enforcement: 'HARD',
                overridable: true,
                appliesTo: () => true
            }]);

            LighteringRule.getApplicableRules = jest.fn().mockResolvedValue([]);

            const plan = {
                vesselCalls: [
                    { portCode: 'PARADIP', callOrder: 1, dischargeTons: 30000 },
                    { portCode: 'HALDIA', callOrder: 2, dischargeTons: 20000 }
                ],
                vesselType: 'CAPE',
                laneCode: 'AUS-IND',
                totalCargoTons: 50000
            };

            const result = await sequenceRuleEngine.validateHaldiaSequence(plan);

            expect(result.valid).toBe(true);
            expect(result.hardViolations).toHaveLength(0);
        });

        it('should fail validation when Haldia is at position 1', async () => {
            SequenceRule.getActiveRules = jest.fn().mockResolvedValue([{
                sequenceId: 'SEQ-HAL-SECOND-001',
                portCode: 'HALDIA',
                requiredPosition: 2,
                enforcement: 'HARD',
                overridable: true,
                appliesTo: () => true
            }]);

            LighteringRule.getApplicableRules = jest.fn().mockResolvedValue([]);

            const plan = {
                vesselCalls: [
                    { portCode: 'HALDIA', callOrder: 1, dischargeTons: 30000 },
                    { portCode: 'PARADIP', callOrder: 2, dischargeTons: 20000 }
                ],
                vesselType: 'CAPE',
                laneCode: 'AUS-IND',
                totalCargoTons: 50000
            };

            const result = await sequenceRuleEngine.validateHaldiaSequence(plan);

            expect(result.valid).toBe(false);
            expect(result.hardViolations).toHaveLength(1);
            expect(result.hardViolations[0].code).toBe('HALDIA_SEQUENCING_VIOLATION');
        });

        it('should pass when Haldia is not in sequence', async () => {
            SequenceRule.getActiveRules = jest.fn().mockResolvedValue([{
                sequenceId: 'SEQ-HAL-SECOND-001',
                portCode: 'HALDIA',
                requiredPosition: 2,
                enforcement: 'HARD',
                overridable: true,
                appliesTo: () => true
            }]);

            LighteringRule.getApplicableRules = jest.fn().mockResolvedValue([]);

            const plan = {
                vesselCalls: [
                    { portCode: 'PARADIP', callOrder: 1, dischargeTons: 30000 },
                    { portCode: 'VIZAG', callOrder: 2, dischargeTons: 20000 }
                ],
                vesselType: 'CAPE',
                laneCode: 'AUS-IND',
                totalCargoTons: 50000
            };

            const result = await sequenceRuleEngine.validateHaldiaSequence(plan);

            expect(result.valid).toBe(true);
            expect(result.hardViolations).toHaveLength(0);
        });

        it('should pass when only one port (no sequencing constraint)', async () => {
            SequenceRule.getActiveRules = jest.fn().mockResolvedValue([{
                sequenceId: 'SEQ-HAL-SECOND-001',
                portCode: 'HALDIA',
                requiredPosition: 2,
                enforcement: 'HARD',
                overridable: true,
                appliesTo: () => false // Doesn't apply to single port
            }]);

            LighteringRule.getApplicableRules = jest.fn().mockResolvedValue([]);

            const plan = {
                vesselCalls: [
                    { portCode: 'HALDIA', callOrder: 1, dischargeTons: 50000 }
                ],
                vesselType: 'CAPE',
                laneCode: 'AUS-IND',
                totalCargoTons: 50000
            };

            const result = await sequenceRuleEngine.validateHaldiaSequence(plan);

            expect(result.valid).toBe(true);
        });
    });

    describe('checkLighteringRequirements', () => {
        it('should fail when insufficient pre-discharge at deep port', async () => {
            SequenceRule.getActiveRules = jest.fn().mockResolvedValue([]);

            LighteringRule.getApplicableRules = jest.fn().mockResolvedValue([{
                ruleId: 'LGT-HAL-001',
                shallowPortCode: 'HALDIA',
                requiredPrePorts: ['PARADIP', 'GANGAVARAM', 'VIZAG'],
                minPreDischargeFraction: 0.20,
                enforcement: 'HARD',
                overridable: true,
                checkLighteringCompliance: jest.fn().mockReturnValue({
                    compliant: false,
                    message: 'Insufficient pre-discharge at deep ports. Required: 20% (10000 tons), Actual: 5000 tons'
                })
            }]);

            const plan = {
                vesselCalls: [
                    { portCode: 'PARADIP', callOrder: 1, dischargeTons: 5000 },
                    { portCode: 'HALDIA', callOrder: 2, dischargeTons: 45000 }
                ],
                vesselType: 'CAPE',
                laneCode: 'AUS-IND',
                totalCargoTons: 50000
            };

            const result = await sequenceRuleEngine.validateHaldiaSequence(plan);

            expect(result.valid).toBe(false);
            expect(result.hardViolations.some(v =>
                v.code === 'HALDIA_LIGHTERING_REQUIREMENT_FAILED'
            )).toBe(true);
        });

        it('should pass when sufficient pre-discharge at deep port', async () => {
            SequenceRule.getActiveRules = jest.fn().mockResolvedValue([]);

            LighteringRule.getApplicableRules = jest.fn().mockResolvedValue([{
                ruleId: 'LGT-HAL-001',
                shallowPortCode: 'HALDIA',
                requiredPrePorts: ['PARADIP', 'GANGAVARAM', 'VIZAG'],
                minPreDischargeFraction: 0.20,
                enforcement: 'HARD',
                overridable: true,
                checkLighteringCompliance: jest.fn().mockReturnValue({
                    compliant: true,
                    message: 'Lightering requirement satisfied',
                    preDischargeAmount: 15000,
                    preDischargePercentage: '30.0'
                })
            }]);

            const plan = {
                vesselCalls: [
                    { portCode: 'PARADIP', callOrder: 1, dischargeTons: 15000 },
                    { portCode: 'HALDIA', callOrder: 2, dischargeTons: 35000 }
                ],
                vesselType: 'CAPE',
                laneCode: 'AUS-IND',
                totalCargoTons: 50000
            };

            const result = await sequenceRuleEngine.validateHaldiaSequence(plan);

            expect(result.valid).toBe(true);
            expect(result.hardViolations).toHaveLength(0);
        });
    });

    describe('isSequenceValid', () => {
        it('should return true for valid sequence [PARADIP, HALDIA]', async () => {
            const result = await sequenceRuleEngine.isSequenceValid(
                ['PARADIP', 'HALDIA'],
                'CAPE',
                'AUS-IND'
            );

            expect(result).toBe(true);
        });

        it('should return false for invalid sequence [HALDIA, PARADIP]', async () => {
            const result = await sequenceRuleEngine.isSequenceValid(
                ['HALDIA', 'PARADIP'],
                'CAPE',
                'AUS-IND'
            );

            expect(result).toBe(false);
        });

        it('should return true when Haldia is not in sequence', async () => {
            const result = await sequenceRuleEngine.isSequenceValid(
                ['PARADIP', 'VIZAG'],
                'CAPE',
                'AUS-IND'
            );

            expect(result).toBe(true);
        });

        it('should return true for single port', async () => {
            const result = await sequenceRuleEngine.isSequenceValid(
                ['PARADIP'],
                'CAPE',
                'AUS-IND'
            );

            expect(result).toBe(true);
        });

        it('should return false when Haldia is at position 3', async () => {
            const result = await sequenceRuleEngine.isSequenceValid(
                ['PARADIP', 'VIZAG', 'HALDIA'],
                'CAPE',
                'AUS-IND'
            );

            expect(result).toBe(false);
        });
    });

    describe('SOFT violations', () => {
        it('should allow save with SOFT violations but include penalties', async () => {
            SequenceRule.getActiveRules = jest.fn().mockResolvedValue([{
                sequenceId: 'SEQ-HAL-SECOND-001',
                portCode: 'HALDIA',
                requiredPosition: 2,
                enforcement: 'SOFT',
                overridable: true,
                penaltyInr: 50000,
                appliesTo: () => true
            }]);

            LighteringRule.getApplicableRules = jest.fn().mockResolvedValue([]);

            const plan = {
                vesselCalls: [
                    { portCode: 'HALDIA', callOrder: 1, dischargeTons: 30000 },
                    { portCode: 'PARADIP', callOrder: 2, dischargeTons: 20000 }
                ],
                vesselType: 'CAPE',
                laneCode: 'AUS-IND',
                totalCargoTons: 50000
            };

            const result = await sequenceRuleEngine.validateHaldiaSequence(plan);

            expect(result.valid).toBe(true); // SOFT violations don't block
            expect(result.softViolations).toHaveLength(1);
            expect(result.summary.totalPenaltyInr).toBe(50000);
        });
    });
});
