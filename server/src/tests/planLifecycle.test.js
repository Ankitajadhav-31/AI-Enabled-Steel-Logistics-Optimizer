/**
 * Plan Lifecycle Integration Tests
 */

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const planLifecycleService = require('../services/planLifecycleService');
const Plan = require('../models/Plan');
const PlanVersion = require('../models/PlanVersion');
const PlanLifecycleLog = require('../models/PlanLifecycleLog');
const { PLAN_STATES } = require('../constants/planStates');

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
    await Plan.deleteMany({});
    await PlanVersion.deleteMany({});
    await PlanLifecycleLog.deleteMany({});
});

describe('Plan Lifecycle Service', () => {
    const mockPlanMeta = {
        name: 'Test Plan',
        planSnapshot: {
            vesselCalls: [
                {
                    vesselId: 'MV_TEST_01',
                    eta: '2025-03-01T00:00:00Z',
                    calls: [{ portCode: 'PARADIP', dischargeTons: 30000 }]
                }
            ],
            rakeRequirements: [{ portCode: 'PARADIP', requiredRakes: 5 }]
        },
        tags: ['test'],
        coverage: { plants: ['TEST_PLANT'], ports: ['PARADIP'] }
    };

    describe('createDraft', () => {
        it('should create a draft plan with version 1', async () => {
            const result = await planLifecycleService.createDraft(mockPlanMeta, 'test_user');

            expect(result.plan).toBeDefined();
            expect(result.plan.status).toBe(PLAN_STATES.DRAFT);
            expect(result.version.versionNumber).toBe(1);
            expect(result.version.statusLabel).toBe(PLAN_STATES.DRAFT);

            const logs = await PlanLifecycleLog.find({ planId: result.plan.planId });
            expect(logs.length).toBe(1);
            expect(logs[0].toState).toBe(PLAN_STATES.DRAFT);
        });
    });

    describe('updateDraft', () => {
        it('should create a new version when updating draft', async () => {
            const { plan } = await planLifecycleService.createDraft(mockPlanMeta, 'test_user');

            const updated = await planLifecycleService.updateDraft(
                plan.planId,
                { planSnapshot: { ...mockPlanMeta.planSnapshot }, notes: 'Updated' },
                'test_user'
            );

            expect(updated.version.versionNumber).toBe(2);
            expect(updated.version.notes).toBe('Updated');

            const versions = await PlanVersion.find({ planId: plan.planId });
            expect(versions.length).toBe(2);
        });
    });

    describe('simulatePlanVersion', () => {
        it('should simulate plan and update status to SIMULATED', async () => {
            const { plan, version } = await planLifecycleService.createDraft(mockPlanMeta, 'test_user');

            const result = await planLifecycleService.simulatePlanVersion(version.versionId, 'test_user');

            expect(result.version.statusLabel).toBe(PLAN_STATES.SIMULATED);
            expect(result.costBreakdown).toBeDefined();
            expect(result.costBreakdown.totalCostInr).toBeGreaterThan(0);
            expect(result.runRef).toBeDefined();

            const updatedPlan = await Plan.findOne({ planId: plan.planId });
            expect(updatedPlan.status).toBe(PLAN_STATES.SIMULATED);
        });
    });

    describe('submitForApproval', () => {
        it('should submit simulated plan for approval', async () => {
            const { plan, version } = await planLifecycleService.createDraft(mockPlanMeta, 'test_user');
            await planLifecycleService.simulatePlanVersion(version.versionId, 'test_user');

            const updatedVersion = await PlanVersion.findOne({ versionId: version.versionId });
            const result = await planLifecycleService.submitForApproval(
                updatedVersion.versionId,
                'test_user',
                'PLANNER'
            );

            expect(result.version.statusLabel).toBe(PLAN_STATES.SUBMITTED);
            expect(result.approvalRequestId).toBeDefined();

            const updatedPlan = await Plan.findOne({ planId: plan.planId });
            expect(updatedPlan.status).toBe(PLAN_STATES.SUBMITTED);
        });

        it('should reject submission of non-simulated plan', async () => {
            const { version } = await planLifecycleService.createDraft(mockPlanMeta, 'test_user');

            await expect(
                planLifecycleService.submitForApproval(version.versionId, 'test_user', 'PLANNER')
            ).rejects.toThrow('Can only submit simulated plans');
        });
    });

    describe('Full Lifecycle Flow', () => {
        it('should complete full lifecycle: DRAFT → SIMULATED → SUBMITTED → APPROVED → ACTIVE → COMPLETED → ARCHIVED', async () => {
            // 1. Create Draft
            const { plan, version } = await planLifecycleService.createDraft(mockPlanMeta, 'planner');
            expect(plan.status).toBe(PLAN_STATES.DRAFT);

            // 2. Simulate
            await planLifecycleService.simulatePlanVersion(version.versionId, 'planner');
            let updatedVersion = await PlanVersion.findOne({ versionId: version.versionId });
            expect(updatedVersion.statusLabel).toBe(PLAN_STATES.SIMULATED);

            // 3. Submit
            const submitResult = await planLifecycleService.submitForApproval(
                updatedVersion.versionId,
                'planner',
                'PLANNER'
            );
            expect(submitResult.version.statusLabel).toBe(PLAN_STATES.SUBMITTED);

            // 4. Approve (mock approval callback)
            await planLifecycleService.onApprovalApproved(submitResult.approvalRequestId, 'manager');
            updatedVersion = await PlanVersion.findOne({ versionId: version.versionId });
            expect(updatedVersion.statusLabel).toBe(PLAN_STATES.APPROVED);

            // 5. Activate
            await planLifecycleService.activatePlanVersion(updatedVersion.versionId, 'manager');
            updatedVersion = await PlanVersion.findOne({ versionId: version.versionId });
            expect(updatedVersion.statusLabel).toBe(PLAN_STATES.ACTIVE);

            // 6. Complete
            await planLifecycleService.completePlanVersion(
                updatedVersion.versionId,
                'All operations completed',
                'executive'
            );
            updatedVersion = await PlanVersion.findOne({ versionId: version.versionId });
            expect(updatedVersion.statusLabel).toBe(PLAN_STATES.COMPLETED);

            // 7. Archive
            await planLifecycleService.archivePlanVersion(updatedVersion.versionId, 'admin');
            updatedVersion = await PlanVersion.findOne({ versionId: version.versionId });
            expect(updatedVersion.statusLabel).toBe(PLAN_STATES.ARCHIVED);
            expect(updatedVersion.archived).toBe(true);

            // Verify lifecycle logs
            const logs = await PlanLifecycleLog.find({ planId: plan.planId }).sort({ timestamp: 1 });
            expect(logs.length).toBeGreaterThanOrEqual(7);
        });
    });

    describe('Lock Management', () => {
        it('should acquire and release lock successfully', async () => {
            const { plan } = await planLifecycleService.createDraft(mockPlanMeta, 'user1');

            const lock = await planLifecycleService.acquireLock(plan.planId, 'user1', 300);
            expect(lock.planId).toBe(plan.planId);
            expect(lock.userId).toBe('user1');

            const released = await planLifecycleService.releaseLock(plan.planId, 'user1');
            expect(released.released).toBe(true);
        });

        it('should prevent concurrent lock acquisition', async () => {
            const { plan } = await planLifecycleService.createDraft(mockPlanMeta, 'user1');

            await planLifecycleService.acquireLock(plan.planId, 'user1', 300);

            await expect(
                planLifecycleService.acquireLock(plan.planId, 'user2', 300)
            ).rejects.toThrow(/locked by user/);
        });
    });

    describe('Force Transition', () => {
        it('should allow admin to force transition to any state', async () => {
            const { plan, version } = await planLifecycleService.createDraft(mockPlanMeta, 'planner');

            const result = await planLifecycleService.forceTransition(
                version.versionId,
                PLAN_STATES.ACTIVE,
                'admin',
                'Emergency activation'
            );

            expect(result.version.statusLabel).toBe(PLAN_STATES.ACTIVE);
            expect(result.version.meta.forceTransition).toBeDefined();
            expect(result.version.meta.forceTransition.reason).toBe('Emergency activation');

            const logs = await PlanLifecycleLog.find({ versionId: version.versionId });
            const forceLog = logs.find(log => log.metadata.forced);
            expect(forceLog).toBeDefined();
        });
    });
});
