/**
 * ML Predictions Routes
 * Direct connection to ML API service on port 5002
 */

const express = require('express');
const router = express.Router();
const axios = require('axios');
const logger = require('../config/logger');

const ML_API_URL = process.env.ML_API_URL || 'http://localhost:5002';

/**
 * @route   GET /api/ml/health
 * @desc    Check ML API health
 * @access  Public
 */
router.get('/health', async (req, res) => {
    try {
        const response = await axios.get(`${ML_API_URL}/health`, { timeout: 5000 });
        res.json({
            success: true,
            status: 'healthy',
            mlApi: response.data
        });
    } catch (error) {
        logger.error('ML API health check failed:', error.message);
        res.json({
            success: false,
            status: 'unhealthy',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/ml/predict/delay
 * @desc    Predict vessel delay using ML model
 * @access  Public (for now)
 */
router.post('/predict/delay', async (req, res) => {
    try {
        const input = req.body;
        
        logger.info('Delay prediction request:', JSON.stringify(input));
        
        const response = await axios.post(`${ML_API_URL}/api/predict/delay`, input, {
            timeout: 10000,
            headers: { 'Content-Type': 'application/json' }
        });
        
        logger.info('Delay prediction response:', JSON.stringify(response.data));
        
        res.json(response.data);
    } catch (error) {
        logger.error('Delay prediction error:', error.message);
        
        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json({
                success: false,
                error: 'ML service unavailable. Please ensure the ML API is running on port 5002.'
            });
        }
        
        res.status(500).json({
            success: false,
            error: error.response?.data?.error || error.message
        });
    }
});

/**
 * @route   POST /api/ml/predict/demurrage
 * @desc    Predict demurrage risk using ML model
 * @access  Public (for now)
 */
router.post('/predict/demurrage', async (req, res) => {
    try {
        const input = req.body;
        
        logger.info('Demurrage prediction request:', JSON.stringify(input));
        
        const response = await axios.post(`${ML_API_URL}/api/predict/demurrage-risk`, input, {
            timeout: 10000,
            headers: { 'Content-Type': 'application/json' }
        });
        
        logger.info('Demurrage prediction response:', JSON.stringify(response.data));
        
        res.json(response.data);
    } catch (error) {
        logger.error('Demurrage prediction error:', error.message);
        
        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json({
                success: false,
                error: 'ML service unavailable. Please ensure the ML API is running on port 5002.'
            });
        }
        
        res.status(500).json({
            success: false,
            error: error.response?.data?.error || error.message
        });
    }
});

/**
 * @route   POST /api/ml/predict/cost
 * @desc    Predict logistics cost using ML model
 * @access  Public (for now)
 */
router.post('/predict/cost', async (req, res) => {
    try {
        const input = req.body;
        
        const response = await axios.post(`${ML_API_URL}/api/predict/cost`, input, {
            timeout: 10000,
            headers: { 'Content-Type': 'application/json' }
        });
        
        res.json(response.data);
    } catch (error) {
        logger.error('Cost prediction error:', error.message);
        
        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json({
                success: false,
                error: 'ML service unavailable'
            });
        }
        
        res.status(500).json({
            success: false,
            error: error.response?.data?.error || error.message
        });
    }
});

/**
 * @route   POST /api/ml/predict/all
 * @desc    Get all predictions in one call
 * @access  Public (for now)
 */
router.post('/predict/all', async (req, res) => {
    try {
        const input = req.body;
        
        // Get delay prediction first
        const delayResponse = await axios.post(`${ML_API_URL}/api/predict/delay`, input, {
            timeout: 10000
        });
        
        // Add predicted delay to demurrage input
        const demurrageInput = {
            ...input,
            preberthing_wait_hours: delayResponse.data.predictions?.point_estimate || 15
        };
        
        // Get demurrage prediction
        const demurrageResponse = await axios.post(`${ML_API_URL}/api/predict/demurrage-risk`, demurrageInput, {
            timeout: 10000
        });
        
        res.json({
            success: true,
            predictions: {
                delay: delayResponse.data.predictions,
                demurrage: demurrageResponse.data.predictions
            }
        });
    } catch (error) {
        logger.error('All predictions error:', error.message);
        
        res.status(500).json({
            success: false,
            error: error.response?.data?.error || error.message
        });
    }
});

module.exports = router;
