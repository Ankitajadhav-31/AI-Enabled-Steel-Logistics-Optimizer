const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// In-memory storage for rail freight rates (can be replaced with MongoDB model)
let railFreightRates = [
    {
        _id: new mongoose.Types.ObjectId().toString(),
        origin: 'PARADIP',
        destination: 'DURGAPUR',
        distance: 450,
        baseFreight: 850,
        fuelSurcharge: 120,
        terminalCharges: 80,
        createdBy: 'System',
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        origin: 'PARADIP',
        destination: 'JAMSHEDPUR',
        distance: 380,
        baseFreight: 720,
        fuelSurcharge: 100,
        terminalCharges: 75,
        createdBy: 'System',
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        origin: 'HALDIA',
        destination: 'DURGAPUR',
        distance: 220,
        baseFreight: 480,
        fuelSurcharge: 65,
        terminalCharges: 60,
        createdBy: 'System',
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        origin: 'HALDIA',
        destination: 'JAMSHEDPUR',
        distance: 280,
        baseFreight: 560,
        fuelSurcharge: 80,
        terminalCharges: 65,
        createdBy: 'System',
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        origin: 'VIZAG',
        destination: 'JAMSHEDPUR',
        distance: 620,
        baseFreight: 1100,
        fuelSurcharge: 150,
        terminalCharges: 90,
        createdBy: 'System',
        createdAt: new Date().toISOString()
    }
];

/**
 * @route   GET /api/rail-freight-rates
 * @desc    Get all rail freight rates
 */
router.get('/', async (req, res) => {
    try {
        res.json({
            success: true,
            data: railFreightRates,
            count: railFreightRates.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch rail freight rates'
        });
    }
});

/**
 * @route   POST /api/rail-freight-rates
 * @desc    Create a new rail freight rate
 */
router.post('/', async (req, res) => {
    try {
        const { origin, destination, distance, baseFreight, fuelSurcharge, terminalCharges, createdBy } = req.body;

        const newRate = {
            _id: new mongoose.Types.ObjectId().toString(),
            origin,
            destination,
            distance: distance || 0,
            baseFreight: baseFreight || 0,
            fuelSurcharge: fuelSurcharge || 0,
            terminalCharges: terminalCharges || 0,
            createdBy: createdBy || 'Rail Controller',
            createdAt: new Date().toISOString()
        };

        railFreightRates.push(newRate);

        res.status(201).json({
            success: true,
            data: newRate
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to create rail freight rate'
        });
    }
});

/**
 * @route   PUT /api/rail-freight-rates/:id
 * @desc    Update a rail freight rate
 */
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = railFreightRates.findIndex(r => r._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Rate not found'
            });
        }

        railFreightRates[index] = { 
            ...railFreightRates[index], 
            ...req.body, 
            updatedAt: new Date().toISOString() 
        };

        res.json({
            success: true,
            data: railFreightRates[index]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to update rail freight rate'
        });
    }
});

/**
 * @route   DELETE /api/rail-freight-rates/:id
 * @desc    Delete a rail freight rate
 */
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = railFreightRates.findIndex(r => r._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Rate not found'
            });
        }

        railFreightRates.splice(index, 1);

        res.json({
            success: true,
            message: 'Rate deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to delete rail freight rate'
        });
    }
});

module.exports = router;
