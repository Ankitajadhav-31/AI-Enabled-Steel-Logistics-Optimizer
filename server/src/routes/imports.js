/**
 * Import Routes
 * 
 * Endpoints for file uploads, SAP pulls, mapping profiles, and import management
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const etlService = require('../services/etlService');
const sapConnector = require('../services/sapConnector');
const ExternalImport = require('../models/ExternalImport');
const MappingProfile = require('../models/MappingProfile');
const SAPConnectorConfig = require('../models/SAPConnectorConfig');
const ImportAudit = require('../models/ImportAudit');

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
    storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.csv', '.xlsx', '.xls'];
        const ext = path.extname(file.originalname).toLowerCase();

        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only CSV and XLSX files are allowed.'));
        }
    }
});

/**
 * POST /api/imports/upload
 * Upload and process file
 */
router.post('/upload', upload.single('file'), async (req, res) => {
    const startTime = Date.now();

    try {
        const { mappingProfileId, dedupeKey, previewOnly } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        if (!mappingProfileId) {
            return res.status(400).json({ error: 'Mapping profile ID is required' });
        }

        // Get mapping profile
        const mappingProfile = await MappingProfile.findById(mappingProfileId);
        if (!mappingProfile) {
            return res.status(404).json({ error: 'Mapping profile not found' });
        }

        // Determine file type
        const ext = path.extname(file.originalname).toLowerCase();
        const fileType = ext === '.csv' ? 'CSV' : 'XLSX';

        // Create import record
        const importId = `IMP-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const importDoc = await ExternalImport.create({
            importId,
            sourceType: fileType,
            sourceName: file.originalname,
            uploadedBy: req.user?._id || '000000000000000000000000', // TODO: Get from auth
            fileName: file.originalname,
            status: 'UPLOADED',
            mappingProfileId,
            dedupeKey,
            targetModel: mappingProfile.targetModel,
            fileMetadata: {
                size: file.size,
                mimeType: file.mimetype,
                encoding: file.encoding
            }
        });

        // Log upload
        await ImportAudit.logEvent(
            importId,
            'UPLOAD',
            `File uploaded: ${file.originalname} (${(file.size / 1024).toFixed(2)} KB)`,
            { fileName: file.originalname, fileSize: file.size },
            'INFO',
            req.user?._id
        );

        // Parse file
        const rows = await etlService.parseFile(file.buffer, fileType);
        importDoc.rowCount = rows.length;
        await importDoc.save();

        // Validate rows
        const { validRows, invalidRows, errors } = await etlService.validateRows(
            rows,
            mappingProfile,
            importId
        );

        importDoc.acceptedCount = validRows.length;
        importDoc.rejectedCount = invalidRows.length;
        importDoc.errors = errors;

        if (previewOnly === 'true' || previewOnly === true) {
            // Preview mode - don't apply
            importDoc.status = 'VALIDATED';
            await importDoc.save();

            // Transform for preview
            const previewRows = validRows.slice(0, 50).map(({ rowNumber, row }) => ({
                rowNumber,
                row: etlService.transformRow(row, mappingProfile.transforms)
            }));

            return res.json({
                importId,
                preview: true,
                totalRows: rows.length,
                validCount: validRows.length,
                invalidCount: invalidRows.length,
                previewRows,
                errors: errors.slice(0, 100),
                invalidRows: invalidRows.slice(0, 20)
            });
        }

        // Apply rows
        const applyResults = await etlService.applyRows(validRows, mappingProfile, importId);

        importDoc.status = applyResults.errors.length > 0 ? 'PARTIAL' : 'APPLIED';
        importDoc.processingTime = Date.now() - startTime;
        await importDoc.save();

        // Increment mapping profile usage
        await mappingProfile.incrementUsage();

        // Log completion
        await ImportAudit.logEvent(
            importId,
            'APPLY',
            `Import completed: ${applyResults.created} created, ${applyResults.updated} updated, ${applyResults.skipped} skipped`,
            applyResults,
            'SUCCESS',
            req.user?._id
        );

        res.json({
            importId,
            status: importDoc.status,
            totalRows: rows.length,
            validCount: validRows.length,
            invalidCount: invalidRows.length,
            created: applyResults.created,
            updated: applyResults.updated,
            skipped: applyResults.skipped,
            errors: [...errors, ...applyResults.errors],
            processingTime: importDoc.processingTime
        });

    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/imports/preview
 * Preview file without applying
 */
router.post('/preview', upload.single('file'), async (req, res) => {
    try {
        const { mappingProfileId } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        if (!mappingProfileId) {
            return res.status(400).json({ error: 'Mapping profile ID is required' });
        }

        const mappingProfile = await MappingProfile.findById(mappingProfileId);
        if (!mappingProfile) {
            return res.status(404).json({ error: 'Mapping profile not found' });
        }

        const ext = path.extname(file.originalname).toLowerCase();
        const fileType = ext === '.csv' ? 'CSV' : 'XLSX';

        const preview = await etlService.previewImport(
            file.buffer,
            fileType,
            mappingProfile,
            100
        );

        res.json(preview);

    } catch (error) {
        console.error('Preview error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/imports/:importId/report
 * Get import report
 */
router.get('/:importId/report', async (req, res) => {
    try {
        const { importId } = req.params;
        const report = await etlService.generateImportReport(importId);
        res.json(report);
    } catch (error) {
        console.error('Report error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/imports/list
 * List imports with filters
 */
router.get('/list', async (req, res) => {
    try {
        const { status, startDate, endDate, limit = 30 } = req.query;

        const query = {};
        if (status) query.status = status;
        if (startDate) query.uploadTimestamp = { $gte: new Date(startDate) };
        if (endDate) {
            query.uploadTimestamp = query.uploadTimestamp || {};
            query.uploadTimestamp.$lte = new Date(endDate);
        }

        const imports = await ExternalImport.find(query)
            .sort({ uploadTimestamp: -1 })
            .limit(parseInt(limit))
            .populate('mappingProfileId', 'name targetModel')
            .lean();

        res.json(imports);
    } catch (error) {
        console.error('List imports error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/imports/:importId/retry
 * Retry failed rows
 */
router.post('/:importId/retry', async (req, res) => {
    try {
        const { importId } = req.params;

        const importDoc = await ExternalImport.findOne({ importId })
            .populate('mappingProfileId');

        if (!importDoc) {
            return res.status(404).json({ error: 'Import not found' });
        }

        if (importDoc.status !== 'FAILED' && importDoc.status !== 'PARTIAL') {
            return res.status(400).json({ error: 'Only failed or partial imports can be retried' });
        }

        // TODO: Implement retry logic for failed rows
        // This would require storing the original file or failed rows

        res.json({ message: 'Retry functionality not yet implemented' });

    } catch (error) {
        console.error('Retry error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ==================== Mapping Profile Routes ====================

/**
 * GET /api/imports/mapping-profiles
 * Get all mapping profiles
 */
router.get('/mapping-profiles', async (req, res) => {
    try {
        const { targetModel, active } = req.query;

        const query = {};
        if (targetModel) query.targetModel = targetModel;
        if (active !== undefined) query.active = active === 'true';

        const profiles = await MappingProfile.find(query)
            .sort({ usageCount: -1, name: 1 })
            .lean();

        res.json(profiles);
    } catch (error) {
        console.error('Get profiles error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/imports/mapping-profiles
 * Create mapping profile
 */
router.post('/mapping-profiles', async (req, res) => {
    try {
        const profileData = req.body;

        // Generate profile ID
        profileData.profileId = `PROF-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        profileData.createdBy = req.user?._id || '000000000000000000000000';

        // Convert objects to Maps
        if (profileData.columnMap && typeof profileData.columnMap === 'object') {
            profileData.columnMap = new Map(Object.entries(profileData.columnMap));
        }
        if (profileData.transforms && typeof profileData.transforms === 'object') {
            profileData.transforms = new Map(Object.entries(profileData.transforms));
        }
        if (profileData.validationRules && typeof profileData.validationRules === 'object') {
            profileData.validationRules = new Map(Object.entries(profileData.validationRules));
        }

        const profile = await MappingProfile.create(profileData);
        res.status(201).json(profile);

    } catch (error) {
        console.error('Create profile error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PUT /api/imports/mapping-profiles/:id
 * Update mapping profile
 */
router.put('/mapping-profiles/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const updates = req.body;

        // Convert objects to Maps
        if (updates.columnMap && typeof updates.columnMap === 'object') {
            updates.columnMap = new Map(Object.entries(updates.columnMap));
        }
        if (updates.transforms && typeof updates.transforms === 'object') {
            updates.transforms = new Map(Object.entries(updates.transforms));
        }
        if (updates.validationRules && typeof updates.validationRules === 'object') {
            updates.validationRules = new Map(Object.entries(updates.validationRules));
        }

        const profile = await MappingProfile.findByIdAndUpdate(id, updates, { new: true });

        if (!profile) {
            return res.status(404).json({ error: 'Profile not found' });
        }

        res.json(profile);

    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/imports/mapping-profiles/:id
 * Delete mapping profile
 */
router.delete('/mapping-profiles/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const profile = await MappingProfile.findByIdAndDelete(id);

        if (!profile) {
            return res.status(404).json({ error: 'Profile not found' });
        }

        res.json({ message: 'Profile deleted successfully' });

    } catch (error) {
        console.error('Delete profile error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ==================== SAP Connector Routes ====================

/**
 * POST /api/imports/sap/pull
 * Trigger SAP OData pull
 */
router.post('/sap/pull', async (req, res) => {
    try {
        const { connectorId, fromDate, toDate } = req.body;

        if (!connectorId) {
            return res.status(400).json({ error: 'Connector ID is required' });
        }

        const result = await sapConnector.scheduleImport(connectorId, {
            fromDate,
            toDate
        });

        res.json(result);

    } catch (error) {
        console.error('SAP pull error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/imports/sap/connectors
 * Get all SAP connectors
 */
router.get('/sap/connectors', async (req, res) => {
    try {
        const { type, enabled } = req.query;

        const query = {};
        if (type) query.type = type;
        if (enabled !== undefined) query.enabled = enabled === 'true';

        const connectors = await SAPConnectorConfig.find(query)
            .populate('mappingProfileId', 'name targetModel')
            .sort({ name: 1 });

        res.json(connectors);
    } catch (error) {
        console.error('Get connectors error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/imports/sap/connectors
 * Create SAP connector
 */
router.post('/sap/connectors', async (req, res) => {
    try {
        const connectorData = req.body;

        connectorData.connectorId = `CONN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        connectorData.createdBy = req.user?._id || '000000000000000000000000';

        const connector = await SAPConnectorConfig.create(connectorData);
        res.status(201).json(connector);

    } catch (error) {
        console.error('Create connector error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/imports/sap/connectors/:id/test
 * Test SAP connector connection
 */
router.post('/sap/connectors/:id/test', async (req, res) => {
    try {
        const { id } = req.params;

        const connector = await SAPConnectorConfig.findById(id);
        if (!connector) {
            return res.status(404).json({ error: 'Connector not found' });
        }

        const result = await sapConnector.testConnection(connector);
        res.json(result);

    } catch (error) {
        console.error('Test connection error:', error);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
