const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// In-memory storage for documents
let documents = [
    {
        _id: new mongoose.Types.ObjectId().toString(),
        name: 'Bill of Lading - MV Ocean Star',
        type: 'bill_of_lading',
        category: 'shipping',
        vesselId: 'MV-OCEAN-STAR',
        fileSize: '245 KB',
        uploadedBy: 'Port Operations',
        uploadedAt: new Date().toISOString(),
        status: 'verified',
        createdAt: new Date().toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        name: 'Quality Certificate - Lot PAR-001',
        type: 'quality_certificate',
        category: 'quality',
        lotId: 'LOT-PAR-001',
        fileSize: '128 KB',
        uploadedBy: 'Quality Control',
        uploadedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        status: 'pending_review',
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    },
    {
        _id: new mongoose.Types.ObjectId().toString(),
        name: 'Customs Declaration - Import 2025-001',
        type: 'customs_declaration',
        category: 'customs',
        fileSize: '512 KB',
        uploadedBy: 'Customs Team',
        uploadedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        status: 'verified',
        createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
    }
];

/**
 * @route   GET /api/documents
 * @desc    Get all documents
 */
router.get('/', async (req, res) => {
    try {
        const { type, category, status } = req.query;
        let filteredDocs = [...documents];

        if (type) filteredDocs = filteredDocs.filter(d => d.type === type);
        if (category) filteredDocs = filteredDocs.filter(d => d.category === category);
        if (status) filteredDocs = filteredDocs.filter(d => d.status === status);

        res.json({
            success: true,
            data: filteredDocs,
            count: filteredDocs.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch documents'
        });
    }
});

/**
 * @route   POST /api/documents
 * @desc    Upload a new document
 */
router.post('/', async (req, res) => {
    try {
        const newDoc = {
            _id: new mongoose.Types.ObjectId().toString(),
            ...req.body,
            status: 'pending_review',
            uploadedAt: new Date().toISOString(),
            createdAt: new Date().toISOString()
        };

        documents.unshift(newDoc);

        res.status(201).json({
            success: true,
            data: newDoc
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to upload document'
        });
    }
});

/**
 * @route   PUT /api/documents/:id
 * @desc    Update document status
 */
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = documents.findIndex(d => d._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        documents[index] = { ...documents[index], ...req.body, updatedAt: new Date().toISOString() };

        res.json({
            success: true,
            data: documents[index]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to update document'
        });
    }
});

/**
 * @route   DELETE /api/documents/:id
 * @desc    Delete a document
 */
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const index = documents.findIndex(d => d._id === id);

        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        documents.splice(index, 1);

        res.json({
            success: true,
            message: 'Document deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to delete document'
        });
    }
});

module.exports = router;
