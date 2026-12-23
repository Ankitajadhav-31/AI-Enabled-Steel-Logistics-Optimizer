const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// In-memory storage for incidents
let incidents = [
    {
        _id: new mongoose.Types.ObjectId().toString(),
        title: 'Rake Delay at Paradip',
        type: 'delay',
        severity: 'medium',
        location: 'PARADIP',
        description: 'Rake RAKE-001 delayed by 4 hours due to track maintenance',
        status: 'open',
        reportedBy: 'Port Operations',
        reportedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        title: 'Quality Issue - High Ash Content',
        type: 'quality',
        severity: 'high',
        location: 'HALDIA',
        description: 'Shipment from vessel MV-OCEAN has ash content 28% exceeding limit',
        status: 'investigating',
        reportedBy: 'Quality Control',
        reportedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        title: 'Equipment Breakdown',
        type: 'equipment',
        severity: 'low',
        location: 'VIZAG',
        description: 'Conveyor belt #3 requires maintenance',
        status: 'resolved',
        reportedBy: 'Maintenance Team',
        reportedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        resolvedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
    }
];

/**
 * @route   GET /api/incidents
 * @desc    Get all incidents
 */
router.get('/', async (req, res) => {
    try {
        const { status, severity, type } = req.query;
        let filteredIncidents = [...incidents];

        if (status) {
            filteredIncidents = filteredIncidents.filter(i => i.status === status);
        }
        if (severity) {
            filteredIncidents = filteredIncidents.filter(i => i.severity === severity);
        }
        if (type) {
            filteredIncidents = filteredIncidents.filter(i => i.type === type);
        }

        res.json({
            success: true,
            data: filteredIncidents,
            count: filteredIncidents.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch incidents'
        });
    }
});

/**
 * @route   POST /api/incidents
 * @desc    Create a new incident
 */
router.post('/', async (req, res) => {
    try {
        const newIncident = {
            _id: new mongoose.Types.ObjectId().toString(),
            ...req.body,
            status: 'open',
            reportedAt: new Date().toISOString(),
            createdAt: new Date().toISOString()
        };

        incidents.unshift(newIncident);

        res.status(201).json({
            success: true,
            data: newIncident
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to create incident'
        });
    }
});

/**
 * @route   PUT /api/incidents/:id
 * @desc    Update an incident
 */
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = incidents.findIndex(i => i._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Incident not found'
            });
        }

        incidents[index] = { ...incidents[index], ...req.body, updatedAt: new Date().toISOString() };

        res.json({
            success: true,
            data: incidents[index]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to update incident'
        });
    }
});

/**
 * @route   PUT /api/incidents/:id/resolve
 * @desc    Resolve an incident
 */
router.put('/:id/resolve', async (req, res) => {
    try {
        const { id } = req.params;
        const { resolution } = req.body;
        const index = incidents.findIndex(i => i._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Incident not found'
            });
        }

        incidents[index] = {
            ...incidents[index],
            status: 'resolved',
            resolution,
            resolvedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        res.json({
            success: true,
            data: incidents[index]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to resolve incident'
        });
    }
});

module.exports = router;
