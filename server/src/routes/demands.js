const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// In-memory storage for demands
let demands = [
    {
        _id: new mongoose.Types.ObjectId().toString(),
        plant: 'JSR',
        period: 'Weekly',
        startDate: '2025-12-02',
        endDate: '2025-12-08',
        coalQuantity: 15000,
        limestoneQuantity: 500,
        status: 'pending',
        submittedDate: '2025-12-01',
        qualitySpecs: { gcvMin: '5500', ashMax: '25', moistureMax: '10' },
        urgency: 'normal',
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        plant: 'DGP',
        period: 'Weekly',
        startDate: '2025-12-02',
        endDate: '2025-12-08',
        coalQuantity: 12000,
        limestoneQuantity: 400,
        status: 'approved',
        submittedDate: '2025-11-30',
        qualitySpecs: { gcvMin: '5500', ashMax: '25', moistureMax: '10' },
        urgency: 'high',
        createdAt: new Date().toISOString()
    }
];

/**
 * @route   GET /api/demands
 * @desc    Get all demands, optionally filtered by plant
 */
router.get('/', async (req, res) => {
    try {
        const { plant } = req.query;
        let filteredDemands = demands;
        
        if (plant) {
            filteredDemands = demands.filter(d => d.plant === plant);
        }

        res.json({
            success: true,
            data: filteredDemands,
            count: filteredDemands.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch demands'
        });
    }
});

/**
 * @route   POST /api/demands
 * @desc    Create a new demand
 */
router.post('/', async (req, res) => {
    try {
        const newDemand = {
            _id: new mongoose.Types.ObjectId().toString(),
            ...req.body,
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        demands.unshift(newDemand);

        res.status(201).json({
            success: true,
            data: newDemand
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to create demand'
        });
    }
});

/**
 * @route   PUT /api/demands/:id
 * @desc    Update a demand
 */
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = demands.findIndex(d => d._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Demand not found'
            });
        }

        demands[index] = { ...demands[index], ...req.body, updatedAt: new Date().toISOString() };

        res.json({
            success: true,
            data: demands[index]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to update demand'
        });
    }
});

module.exports = router;
