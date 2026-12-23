/**
 * Planned vs Actual API Routes
 * Handles reconciliation records and variance analysis
 */

const express = require('express');
const router = express.Router();
const PlannedActualRecord = require('../models/PlannedActualRecord');
const { v4: uuidv4 } = require('uuid');

// Create a new planned vs actual record
router.post('/', async (req, res) => {
    try {
        const recordData = {
            recordId: req.body.recordId || `REC-${Date.now()}-${uuidv4().slice(0, 8)}`,
            planVersionId: req.body.planVersionId,
            costRunId: req.body.costRunId,
            planned: req.body.planned,
            actual: req.body.actual,
            variance: req.body.variance,
            reconciledAt: new Date(),
            reconciledBy: req.body.reconciledBy || 'system',
            reconcileVersion: req.body.reconcileVersion || '1.0',
            dataQuality: req.body.dataQuality || {},
            status: req.body.status || 'RECONCILED',
            notes: req.body.notes
        };

        const record = new PlannedActualRecord(recordData);
        await record.save();

        res.status(201).json({
            success: true,
            data: record
        });
    } catch (error) {
        console.error('Error creating planned actual record:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get all planned vs actual records with filters
router.get('/', async (req, res) => {
    try {
        const {
            planVersionId,
            costRunId,
            status,
            startDate,
            endDate,
            limit = 50,
            skip = 0
        } = req.query;

        const query = {};

        if (planVersionId) query.planVersionId = planVersionId;
        if (costRunId) query.costRunId = costRunId;
        if (status) query.status = status;

        if (startDate || endDate) {
            query.reconciledAt = {};
            if (startDate) query.reconciledAt.$gte = new Date(startDate);
            if (endDate) query.reconciledAt.$lte = new Date(endDate);
        }

        const records = await PlannedActualRecord.find(query)
            .sort({ reconciledAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(skip));

        const total = await PlannedActualRecord.countDocuments(query);

        res.json({
            success: true,
            data: records,
            pagination: {
                total,
                limit: parseInt(limit),
                skip: parseInt(skip),
                hasMore: total > parseInt(skip) + parseInt(limit)
            }
        });
    } catch (error) {
        console.error('Error fetching planned actual records:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get record by ID
router.get('/:recordId', async (req, res) => {
    try {
        const record = await PlannedActualRecord.findOne({ recordId: req.params.recordId });

        if (!record) {
            return res.status(404).json({
                success: false,
                error: 'Record not found'
            });
        }

        res.json({
            success: true,
            data: record
        });
    } catch (error) {
        console.error('Error fetching record:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get records by vessel ID
router.get('/vessel/:vesselId', async (req, res) => {
    try {
        const records = await PlannedActualRecord.findByVessel(req.params.vesselId);

        res.json({
            success: true,
            data: records
        });
    } catch (error) {
        console.error('Error fetching records by vessel:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get variance statistics
router.get('/stats/variance', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const dateRange = {};
        if (startDate) dateRange.start = startDate;
        if (endDate) dateRange.end = endDate;

        const stats = await PlannedActualRecord.getVarianceStats(dateRange);

        res.json({
            success: true,
            data: stats[0] || {
                avgVarianceInr: 0,
                avgVariancePct: 0,
                totalRecords: 0,
                positiveVariances: 0
            }
        });
    } catch (error) {
        console.error('Error fetching variance stats:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Update record status
router.patch('/:recordId/status', async (req, res) => {
    try {
        const { status, notes } = req.body;

        const record = await PlannedActualRecord.findOne({ recordId: req.params.recordId });

        if (!record) {
            return res.status(404).json({
                success: false,
                error: 'Record not found'
            });
        }

        record.status = status;
        if (notes) record.notes = notes;
        await record.save();

        res.json({
            success: true,
            data: record
        });
    } catch (error) {
        console.error('Error updating record status:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Add variance driver
router.post('/:recordId/drivers', async (req, res) => {
    try {
        const record = await PlannedActualRecord.findOne({ recordId: req.params.recordId });

        if (!record) {
            return res.status(404).json({
                success: false,
                error: 'Record not found'
            });
        }

        const driver = {
            driver: req.body.driver,
            deltaInr: req.body.deltaInr,
            explanation: req.body.explanation,
            category: req.body.category || 'COST'
        };

        record.variance.drivers.push(driver);
        await record.save();

        res.json({
            success: true,
            data: record
        });
    } catch (error) {
        console.error('Error adding variance driver:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
