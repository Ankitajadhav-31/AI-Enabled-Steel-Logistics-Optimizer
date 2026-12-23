/**
 * Integration Tests for Contingency API
 */

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const ContingencySet = require('../models/ContingencySet');
const ContingencyOption = require('../models/ContingencyOption');
const ContingencyAudit = require('../models/ContingencyAudit');

// Mock auth middleware
jest.mock('../middleware/auth', () => ({
    protect: (req, res, next) => {
        req.user = { email: 'test@example.com', role: 'admin' };
        next();
    },
    authorize: (...roles) => (req, res, next) => next()
}));

// Mock optimizer adapter
jest.mock('../services/optimizerAdapter', () => ({
    runOptimizer: jest.fn().mockResolvedValue({
        totalCostInr: 155000000,
        components: {
            oceanFreightInr: 82000000,
            portHandlingInr: 19000000,
            railwayFreightInr: 32000000,
            demurrageInr: 13000000,
            storageInr: 3500000,
            otherInr: 500000
        }
    }),
    mockOptimizerCompute: jest.fn().mockReturnValue({
        totalCostInr: 155000000,
        components: {
            oceanFreightInr: 82000000,
            portHandlingInr: 19000000,
            railwayFreightInr: 32000000,
            demurrageInr: 13000000,
            storageInr: 3500000,
            otherInr: 500000
        }
    })
}));

// Mock socket server
jest.mock('../services/socketServer', () => ({
    emitProgress: jest.fn()
}));

const mockTriggerEvent = {
    triggerId: 'EVT-INT-001',
    vesselId: 'MV_INTEGRATION_TEST',
    voyageNo: 'IT-001',
    currentPort: 'PARADIP',
    plannedNextPort: 'HALDIA',
    eta: '2025-02-15T18:00:00Z',
    reason: 'Integration test trigger',
    vesselDraftM: 17.5,
    parcelTons: 53000,
    priority: 'HIGH'
};

describe('Contingency API Integration Tests', () => {
    let testSetId;

    beforeAll(async () => {
        // Connect to test database
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/steel-logistics-test');
        }
    });

    afterAll(async () => {
        // Cleanup
        await ContingencySet.deleteMany({ name: /Integration/ });
        await ContingencyOption.deleteMany({ setId: /CSET-/ });
        await ContingencyAudit.deleteMany({ user: 'test@example.com' });
        await mongoose.connection.close();
    });

    describe('POST /api/contingency/trigger', () => {
        it('should create contingency set with candidates', async () => {
            const response = await request(app)
                .post('/api/contingency/trigger')
                .send({
                    triggerEvent: mockTriggerEvent,
                    topK: 5
                })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.setId).toBeDefined();
            expect(response.body.optionCount).toBeGreaterThan(0);
            expect(response.body.options).toBeDefined();
            expect(Array.isArray(response.body.options)).toBe(true);

            testSetId = response.body.setId;

            // Verify options have required fields
            const firstOption = response.body.options[0];
            expect(firstOption.optionId).toBeDefined();
            expect(firstOption.type).toBeDefined();
            expect(firstOption.rank).toBeDefined();
            expect(firstOption.costDeltaInr).toBeDefined();
        });

        it('should return error for missing trigger event', async () => {
            const response = await request(app)
                .post('/api/contingency/trigger')
                .send({})
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('triggerEvent');
        });

        it('should return error for missing vesselId', async () => {
            const response = await request(app)
                .post('/api/contingency/trigger')
                .send({
                    triggerEvent: { reason: 'Test' }
                })
                .expect(400);

            expect(response.body.success).toBe(false);
        });
    });

    describe('GET /api/contingency/sets/:setId', () => {
        it('should return contingency set with options', async () => {
            const response = await request(app)
                .get(`/api/contingency/sets/${testSetId}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.set).toBeDefined();
            expect(response.body.set.setId).toBe(testSetId);
            expect(response.body.options).toBeDefined();
            expect(Array.isArray(response.body.options)).toBe(true);
        });

        it('should return 404 for non-existent set', async () => {
            const response = await request(app)
                .get('/api/contingency/sets/CSET-NONEXISTENT')
                .expect(404);

            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/contingency/sets/:setId/full-run', () => {
        it('should start full optimization', async () => {
            const response = await request(app)
                .post(`/api/contingency/sets/${testSetId}/full-run`)
                .send({ topK: 3 })
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toContain('started');
            expect(response.body.topK).toBe(3);
        });
    });

    describe('GET /api/contingency/sets/list', () => {
        it('should return list of contingency sets', async () => {
            const response = await request(app)
                .get('/api/contingency/sets/list')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.sets)).toBe(true);

            // Should include our test set
            const testSet = response.body.sets.find(s => s.setId === testSetId);
            expect(testSet).toBeDefined();
        });
    });

    describe('GET /api/contingency/options/:optionId', () => {
        it('should return option details', async () => {
            // First get an option ID
            const setResponse = await request(app)
                .get(`/api/contingency/sets/${testSetId}`)
                .expect(200);

            const optionId = setResponse.body.options[0].optionId;

            const response = await request(app)
                .get(`/api/contingency/options/${optionId}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.option).toBeDefined();
            expect(response.body.option.optionId).toBe(optionId);
        });

        it('should return 404 for non-existent option', async () => {
            const response = await request(app)
                .get('/api/contingency/options/OPT-NONEXISTENT')
                .expect(404);

            expect(response.body.success).toBe(false);
        });
    });

    describe('POST /api/contingency/options/:optionId/reject', () => {
        it('should reject an option', async () => {
            // Get an option ID
            const setResponse = await request(app)
                .get(`/api/contingency/sets/${testSetId}`)
                .expect(200);

            const optionId = setResponse.body.options[0].optionId;

            const response = await request(app)
                .post(`/api/contingency/options/${optionId}/reject`)
                .send({ reason: 'Test rejection' })
                .expect(200);

            expect(response.body.success).toBe(true);

            // Verify option is rejected
            const optionResponse = await request(app)
                .get(`/api/contingency/options/${optionId}`)
                .expect(200);

            expect(optionResponse.body.option.status).toBe('REJECTED');
        });
    });

    describe('GET /api/contingency/sets/:setId/export/csv', () => {
        it('should export CSV', async () => {
            const response = await request(app)
                .get(`/api/contingency/sets/${testSetId}/export/csv`)
                .expect(200);

            expect(response.headers['content-type']).toContain('text/csv');
            expect(response.text).toContain('Rank');
            expect(response.text).toContain('Option ID');
        });
    });

    describe('GET /api/contingency/sets/:setId/audit', () => {
        it('should return audit trail', async () => {
            const response = await request(app)
                .get(`/api/contingency/sets/${testSetId}/audit`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.audits)).toBe(true);

            // Should have audit entries from our operations
            expect(response.body.audits.length).toBeGreaterThan(0);
        });
    });

    describe('GET /api/contingency/seed/triggers', () => {
        it('should return sample trigger events', async () => {
            const response = await request(app)
                .get('/api/contingency/seed/triggers')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.triggers)).toBe(true);
            expect(response.body.triggers.length).toBeGreaterThan(0);
        });
    });

    describe('GET /api/contingency/seed/ports', () => {
        it('should return ports master data', async () => {
            const response = await request(app)
                .get('/api/contingency/seed/ports')
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.ports)).toBe(true);
            expect(response.body.ports.length).toBeGreaterThan(0);

            // Verify port structure
            const port = response.body.ports[0];
            expect(port.code).toBeDefined();
            expect(port.maxDraftM).toBeDefined();
        });
    });
});
