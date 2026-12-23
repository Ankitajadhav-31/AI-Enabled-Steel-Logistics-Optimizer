const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// Simple in-memory storage for rail schedules (can be replaced with MongoDB model)
let railSchedules = [
    {
        _id: new mongoose.Types.ObjectId().toString(),
        rakeId: 'RAKE-001',
        origin: 'PARADIP',
        destination: 'DURGAPUR',
        departureDate: new Date().toISOString().split('T')[0],
        departureTime: '08:00',
        estimatedArrival: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        priority: 'high',
        status: 'scheduled',
        createdBy: 'System',
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        rakeId: 'RAKE-002',
        origin: 'HALDIA',
        destination: 'JAMSHEDPUR',
        departureDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        departureTime: '14:00',
        estimatedArrival: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        priority: 'normal',
        status: 'scheduled',
        createdBy: 'System',
        createdAt: new Date().toISOString()
    }
];

/**
 * @route   GET /api/rail-schedules
 * @desc    Get all rail schedules
 */
router.get('/', async (req, res) => {
    try {
        res.json({
            success: true,
            data: railSchedules,
            count: railSchedules.length
        });
    } catch (error) {
        console.error('Failed to fetch rail schedules:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch rail schedules'
        });
    }
});

/**
 * @route   POST /api/rail-schedules
 * @desc    Create a new rail schedule
 */
router.post('/', async (req, res) => {
    try {
        const { rakeId, origin, destination, departureDate, departureTime, priority, createdBy } = req.body;

        const newSchedule = {
            _id: new mongoose.Types.ObjectId().toString(),
            rakeId,
            origin,
            destination,
            departureDate,
            departureTime,
            priority: priority || 'normal',
            status: 'scheduled',
            createdBy: createdBy || 'Rail Controller',
            createdAt: new Date().toISOString()
        };

        railSchedules.unshift(newSchedule);

        res.status(201).json({
            success: true,
            data: newSchedule
        });
    } catch (error) {
        console.error('Failed to create rail schedule:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to create rail schedule'
        });
    }
});

/**
 * @route   PUT /api/rail-schedules/:id
 * @desc    Update a rail schedule
 */
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = railSchedules.findIndex(s => s._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Schedule not found'
            });
        }

        railSchedules[index] = { ...railSchedules[index], ...req.body, updatedAt: new Date().toISOString() };

        res.json({
            success: true,
            data: railSchedules[index]
        });
    } catch (error) {
        console.error('Failed to update rail schedule:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to update rail schedule'
        });
    }
});

/**
 * @route   DELETE /api/rail-schedules/:id
 * @desc    Delete a rail schedule
 */
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = railSchedules.findIndex(s => s._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Schedule not found'
            });
        }

        railSchedules.splice(index, 1);

        res.json({
            success: true,
            message: 'Schedule deleted successfully'
        });
    } catch (error) {
        console.error('Failed to delete rail schedule:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to delete rail schedule'
        });
    }
});

module.exports = router;
