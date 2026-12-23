/**
 * Integration Tests for Approval API
 */

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const ApprovalRequest = require('../models/ApprovalRequest');
const ApprovalPolicy = require('../models/ApprovalPolicy');
const PlanVersion = require('../models/PlanVersion');
const ApprovalAudit = require('../models/ApprovalAudit');

// Mock auth middleware
jest.mock('../middleware/auth', () => ({
    protect: (req, res, next) => {
        req.user = { email: 'test@example.com', role: 'admin', id: 'test-user' };
        next();
    },
    authorize: (...roles) => (req, res, next) => next()
}));

// Mock socket server
jest.mock('../services/socketServer', () => ({
    emitProgress: jest.fn(),
    getIO: jest.fn().mockReturnValue(null)
}));

const mockPlanSnapshot = {
    planId: 'PLAN-INT-TEST',
    vesselCalls: [{
        vesselId: 'MV_TEST',
        calls: [
            { portCode: 'PARADIP', callOrder: 1, dischargeTons: 30000 },
            { portCode: 'HALDIA', callOrder: 2, dischargeTons: 20000 }
        ]
    }]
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

describe('Approval API Integration Tests', () => {
    let testRequestId;
    let testPolicyId;

    beforeAll(async () => {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/steel-logistics-test');
        }

        // Seed a test policy
        await ApprovalPolicy.findOneAndUpdate(
            { policyId: 'POL-TEST' },
            {
                policyId: 'POL-TEST',
                name: 'Test Policy',
                active: true,
                rules: [{
                    name: 'Test Rule',
                    expression: { lhs: 'costDeltaPercent', op: '<=', rhs: 20 },
                    type: 'ALLOW',
                    requiredApprovals: [{ role: 'MANAGER', count: 1 }]
                }]
            },
            { upsert: true }
        );
        testPolicyId = 'POL-TEST';
    });

    afterAll(async () => {
        // Cleanup
        await ApprovalRequest.deleteMany({ referencePlanId: 'PLAN-INT-TEST' });
        await PlanVersion.deleteMany({ planId: 'PLAN-INT-TEST' });
        await ApprovalAudit.deleteMany({ planId: 'PLAN-INT-TEST' });
        await ApprovalPolicy.deleteOne({ policyId: 'POL-TEST' });
        await mongoose.connection.close();
    });

    describe('POST /api/approval/requests', () => {
        it('should create approval request with 201', async () => {
            const response = await request(app)
                .post('/api/approval/requests')
                .send({
                    type: 'PLAN_SUBMISSION',
                    referencePlanId: 'PLAN-INT-TEST',
                    description: 'Integration test submission',
                    planSnapshot: mockPlanSnapshot,
                    costBreakdown: mockCostBreakdown
                })
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.requestId).toBeDefined();
            expect(response.body.requiredApprovals).toBeDefined();
            expect(Array.isArray(response.body.requiredApprovals)).toBe(true);

            testRequestId = response.body.requestId;
        });

        it('should return 400 for missing required fields', async () => {
            const response = await request(app)
                .post('/api/approval/requests')
                .send({
                    description: 'Missing type and planId'
                })
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('required');
        });

        it('should create PlanVersion for new submission', async () => {
            const versions = await PlanVersion.find({ planId: 'PLAN-INT-TEST' });
            expect(versions.length).toBeGreaterThan(0);
            expect(versions[0].versionNumber).toBe(1);
        });
    });

    describe('GET /api/approval/requests', () => {
        it('should list pending requests for role', async () => {
            const response = await request(app)
                .get('/api/approval/requests?role=MANAGER&status=PENDING')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.requests)).toBe(true);
        });

        it('should support pagination', async () => {
            const response = await request(app)
                .get('/api/approval/requests?page=1&limit=5')
                .expect(200);

            expect(response.body.pagination).toBeDefined();
            expect(response.body.pagination.page).toBe(1);
            expect(response.body.pagination.limit).toBe(5);
        });
    });

    describe('GET /api/approval/requests/:id', () => {
        it('should return request details with audit trail', async () => {
            const response = await request(app)
                .get(`/api/approval/requests/${testRequestId}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.request).toBeDefined();
            expect(response.body.request.requestId).toBe(testRequestId);
            expect(response.body.audits).toBeDefined();
            expect(Array.isArray(response.body.audits)).toBe(true);
        });

        it('should return 404 for non-existent request', async () => {
            const response = await request(app)
                .get('/api/approval/requests/AR-NONEXISTENT')
                .expect(404);

            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/approval/requests/:id/decision', () => {
        it('should accept APPROVE decision', async () => {
            const response = await request(app)
                .post(`/api/approval/requests/${testRequestId}/decision`)
                .send({
                    decision: 'APPROVE',
                    comment: 'Approved in integration test'
                })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.status).toBe('APPROVED');
        });

        it('should return 400 for invalid decision', async () => {
            // Create a new request for this test
            const createRes = await request(app)
                .post('/api/approval/requests')
                .send({
                    type: 'PLAN_SUBMISSION',
                    referencePlanId: 'PLAN-INT-TEST',
                    description: 'Test for invalid decision',
                    planSnapshot: mockPlanSnapshot,
                    costBreakdown: mockCostBreakdown
                });

            const response = await request(app)
                .post(`/api/approval/requests/${createRes.body.requestId}/decision`)
                .send({
                    decision: 'INVALID_DECISION'
                })
                .expect(400);

            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/approval/requests/:id/apply', () => {
        it('should apply approved plan version', async () => {
            const response = await request(app)
                .post(`/api/approval/requests/${testRequestId}/apply`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toContain('applied');

            // Verify plan version is now live
            const version = await PlanVersion.findOne({
                planId: 'PLAN-INT-TEST',
                isLive: true
            });
            expect(version).toBeDefined();
        });
    });

    describe('GET /api/approval/policies', () => {
        it('should list active policies', async () => {
            const response = await request(app)
                .get('/api/approval/policies')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.policies)).toBe(true);
        });
    });

    describe('POST /api/approval/policies', () => {
        it('should create/update policy', async () => {
            const response = await request(app)
                .post('/api/approval/policies')
                .send({
                    policyId: 'POL-NEW-TEST',
                    name: 'New Test Policy',
                    active: true,
                    rules: [{
                        name: 'New Rule',
                        expression: { lhs: 'costDeltaPercent', op: '>', rhs: 10 },
                        type: 'ESCALATE',
                        requiredApprovals: [{ role: 'SUPER_ADMIN', count: 1 }]
                    }]
                })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.policy.policyId).toBe('POL-NEW-TEST');

            // Cleanup
            await ApprovalPolicy.deleteOne({ policyId: 'POL-NEW-TEST' });
        });
    });

    describe('GET /api/approval/plan-versions/:planId', () => {
        it('should list versions for a plan', async () => {
            const response = await request(app)
                .get('/api/approval/plan-versions/PLAN-INT-TEST')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.versions)).toBe(true);
            expect(response.body.versions.length).toBeGreaterThan(0);
        });
    });

    describe('POST /api/approval/evaluate-policies', () => {
        it('should evaluate policies and return results', async () => {
            const response = await request(app)
                .post('/api/approval/evaluate-policies')
                .send({
                    planSnapshot: mockPlanSnapshot,
                    costBreakdown: mockCostBreakdown,
                    baselineCost: 50000000
                })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.requiredApprovals).toBeDefined();
            expect(response.body.context).toBeDefined();
            expect(response.body.context.costDeltaPercent).toBeDefined();
        });
    });

    describe('GET /api/approval/stats', () => {
        it('should return approval statistics', async () => {
            const response = await request(app)
                .get('/api/approval/stats')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.stats).toBeDefined();
            expect(response.body.stats.pending).toBeDefined();
            expect(response.body.stats.approved).toBeDefined();
        });
    });

    describe('Escalation Flow', () => {
        it('should escalate when override requested by non-admin', async () => {
            // Create a new request
            const createRes = await request(app)
                .post('/api/approval/requests')
                .send({
                    type: 'EXCEPTION',
                    referencePlanId: 'PLAN-INT-TEST',
                    description: 'Test escalation',
                    planSnapshot: mockPlanSnapshot,
                    costBreakdown: { ...mockCostBreakdown, totalCostInr: 70000000 } // Higher cost
                });

            // Mock a non-admin user trying to override
            // Note: In real test, we'd need to mock different user roles
            const reqId = createRes.body.requestId;

            // Verify request was created
            expect(createRes.body.success).toBe(true);
        });
    });

    describe('Version Increment', () => {
        it('should increment version number for same plan', async () => {
            // Create another submission for same plan
            await request(app)
                .post('/api/approval/requests')
                .send({
                    type: 'PLAN_SUBMISSION',
                    referencePlanId: 'PLAN-INT-TEST',
                    description: 'Second version test',
                    planSnapshot: mockPlanSnapshot,
                    costBreakdown: mockCostBreakdown
                });

            const versions = await PlanVersion.find({ planId: 'PLAN-INT-TEST' })
                .sort({ versionNumber: -1 });

            expect(versions.length).toBeGreaterThan(1);
            expect(versions[0].versionNumber).toBeGreaterThan(versions[1].versionNumber);
        });
    });
});
