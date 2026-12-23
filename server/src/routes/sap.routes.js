/**
 * SAP Integration Routes
 * Handles SAP OData/RFC connections, data import/export
 */

const express = require('express');
const router = express.Router();
const SAPConnectorConfig = require('../models/SAPConnectorConfig');
const MappingProfile = require('../models/MappingProfile');
const ImportAudit = require('../models/ImportAudit');
const sapConnector = require('../services/sapConnector');
const etlService = require('../services/etlService');

// ============ CONNECTOR MANAGEMENT ============

/**
 * GET /api/sap/connectors
 * List all SAP connectors
 */
router.get('/connectors', async (req, res) => {
    try {
        const { type, enabled } = req.query;
        const query = {};
        
        if (type) query.type = type;
        if (enabled !== undefined) query.enabled = enabled === 'true';
        
        const connectors = await SAPConnectorConfig.find(query)
            .populate('mappingProfileId', 'name targetCollection')
            .sort({ name: 1 });
        
        res.json({
            success: true,
            count: connectors.length,
            data: connectors
        });
    } catch (error) {
        console.error('List connectors error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/sap/connectors/:id
 * Get single connector details
 */
router.get('/connectors/:id', async (req, res) => {
    try {
        const connector = await SAPConnectorConfig.findOne({ connectorId: req.params.id })
            .populate('mappingProfileId');
        
        if (!connector) {
            return res.status(404).json({ success: false, error: 'Connector not found' });
        }
        
        res.json({ success: true, data: connector });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/sap/connectors
 * Create new SAP connector
 */
router.post('/connectors', async (req, res) => {
    try {
        const {
            name, type, baseUrl, entitySet, authType,
            credentials, mappingProfileId, scheduleCron,
            pullConfig, notes
        } = req.body;
        
        // Generate connector ID
        const connectorId = `SAP-${type}-${Date.now()}`;
        
        // Validate mapping profile exists
        const mappingProfile = await MappingProfile.findById(mappingProfileId);
        if (!mappingProfile) {
            return res.status(400).json({ success: false, error: 'Invalid mapping profile' });
        }
        
        const connector = new SAPConnectorConfig({
            connectorId,
            name,
            type,
            baseUrl,
            entitySet,
            authType: authType || 'BASIC',
            credentials,
            mappingProfileId,
            scheduleCron,
            pullConfig,
            notes,
            createdBy: req.user?._id || '000000000000000000000000'
        });
        
        await connector.save();
        
        // Log creation
        await ImportAudit.logEvent(
            connectorId,
            'CONNECTOR_CREATED',
            `SAP connector "${name}" created`,
            { type, baseUrl },
            'INFO'
        );
        
        res.status(201).json({ success: true, data: connector });
    } catch (error) {
        console.error('Create connector error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/sap/connectors/:id
 * Update SAP connector
 */
router.put('/connectors/:id', async (req, res) => {
    try {
        const connector = await SAPConnectorConfig.findOne({ connectorId: req.params.id });
        
        if (!connector) {
            return res.status(404).json({ success: false, error: 'Connector not found' });
        }
        
        const allowedUpdates = [
            'name', 'baseUrl', 'entitySet', 'authType', 'credentials',
            'mappingProfileId', 'scheduleCron', 'enabled', 'pullConfig', 'notes'
        ];
        
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                connector[field] = req.body[field];
            }
        });
        
        await connector.save();
        
        res.json({ success: true, data: connector });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * DELETE /api/sap/connectors/:id
 * Delete SAP connector
 */
router.delete('/connectors/:id', async (req, res) => {
    try {
        const connector = await SAPConnectorConfig.findOneAndDelete({ connectorId: req.params.id });
        
        if (!connector) {
            return res.status(404).json({ success: false, error: 'Connector not found' });
        }
        
        res.json({ success: true, message: 'Connector deleted' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ CONNECTION TESTING ============

/**
 * POST /api/sap/connectors/:id/test
 * Test SAP connection
 */
router.post('/connectors/:id/test', async (req, res) => {
    try {
        const connector = await SAPConnectorConfig.findOne({ connectorId: req.params.id });
        
        if (!connector) {
            return res.status(404).json({ success: false, error: 'Connector not found' });
        }
        
        const result = await sapConnector.testConnection(connector);
        
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ DATA IMPORT ============

/**
 * POST /api/sap/import/:connectorId
 * Trigger manual import from SAP
 */
router.post('/import/:connectorId', async (req, res) => {
    try {
        const { fromDate, toDate, preview } = req.body;
        
        const connector = await SAPConnectorConfig.findOne({ connectorId: req.params.connectorId })
            .populate('mappingProfileId');
        
        if (!connector) {
            return res.status(404).json({ success: false, error: 'Connector not found' });
        }
        
        if (!connector.enabled) {
            return res.status(400).json({ success: false, error: 'Connector is disabled' });
        }
        
        // Pull data from SAP
        const importResult = await sapConnector.scheduleImport(req.params.connectorId, {
            fromDate,
            toDate
        });
        
        if (preview) {
            // Return preview without saving
            return res.json({
                success: true,
                preview: true,
                recordCount: importResult.data.length,
                sampleData: importResult.data.slice(0, 10)
            });
        }
        
        // Process through ETL if mapping profile exists
        if (connector.mappingProfileId) {
            const etlResult = await etlService.processImport(
                importResult.data,
                connector.mappingProfileId,
                { source: 'SAP', connectorId: connector.connectorId }
            );
            
            return res.json({
                success: true,
                importId: importResult.importId,
                sapRecords: importResult.recordCount,
                etlResult: {
                    inserted: etlResult.inserted,
                    updated: etlResult.updated,
                    skipped: etlResult.skipped,
                    errors: etlResult.errors
                }
            });
        }
        
        res.json({
            success: true,
            importId: importResult.importId,
            recordCount: importResult.recordCount
        });
    } catch (error) {
        console.error('SAP import error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/sap/import/history
 * Get import history
 */
router.get('/import/history', async (req, res) => {
    try {
        const { connectorId, limit = 50 } = req.query;
        
        const query = { eventType: { $in: ['SAP_PULL', 'CONNECTOR_CREATED'] } };
        if (connectorId) {
            query.importId = { $regex: connectorId };
        }
        
        const history = await ImportAudit.find(query)
            .sort({ timestamp: -1 })
            .limit(parseInt(limit));
        
        res.json({ success: true, data: history });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ DATA EXPORT TO SAP ============

/**
 * POST /api/sap/export/plan
 * Export optimization plan to SAP format
 */
router.post('/export/plan', async (req, res) => {
    try {
        const { planId, format = 'IDOC' } = req.body;
        
        // Get plan data (mock for now)
        const planData = req.body.planData || {
            planId,
            vessels: [],
            allocations: [],
            timestamp: new Date()
        };
        
        let exportData;
        
        if (format === 'IDOC') {
            // Convert to SAP IDoc format
            exportData = convertToIDoc(planData);
        } else if (format === 'BAPI') {
            // Convert to BAPI structure
            exportData = convertToBAPI(planData);
        } else {
            // JSON format
            exportData = planData;
        }
        
        // Log export
        await ImportAudit.logEvent(
            `EXPORT-${planId}-${Date.now()}`,
            'SAP_EXPORT',
            `Plan ${planId} exported to SAP format`,
            { planId, format },
            'INFO'
        );
        
        res.json({
            success: true,
            format,
            data: exportData
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/sap/export/dispatch
 * Export dispatch instructions to SAP
 */
router.post('/export/dispatch', async (req, res) => {
    try {
        const { dispatchId, allocations } = req.body;
        
        // Convert to SAP dispatch format
        const sapDispatch = {
            DISPATCH_ID: dispatchId,
            CREATED_AT: new Date().toISOString(),
            ITEMS: allocations.map((alloc, idx) => ({
                ITEM_NO: String(idx + 1).padStart(6, '0'),
                VESSEL_ID: alloc.vesselId,
                PORT_CODE: alloc.portCode,
                PLANT_CODE: alloc.plantCode,
                QUANTITY_MT: alloc.quantity,
                CARGO_TYPE: alloc.cargoType || 'COAL',
                RAKE_COUNT: alloc.rakes || Math.ceil(alloc.quantity / 4000),
                PRIORITY: alloc.priority || 'NORMAL'
            }))
        };
        
        res.json({
            success: true,
            format: 'SAP_DISPATCH',
            data: sapDispatch
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ SCHEDULED JOBS ============

/**
 * GET /api/sap/schedules
 * Get all scheduled SAP imports
 */
router.get('/schedules', async (req, res) => {
    try {
        const scheduledConnectors = await SAPConnectorConfig.getScheduledConnectors();
        
        res.json({
            success: true,
            count: scheduledConnectors.length,
            data: scheduledConnectors.map(c => ({
                connectorId: c.connectorId,
                name: c.name,
                type: c.type,
                schedule: c.scheduleCron,
                enabled: c.enabled,
                lastSuccess: c.lastSuccessAt,
                lastFailure: c.lastFailureAt,
                successRate: c.successRate
            }))
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/sap/schedules/:connectorId/run
 * Manually trigger scheduled import
 */
router.post('/schedules/:connectorId/run', async (req, res) => {
    try {
        const result = await sapConnector.scheduleImport(req.params.connectorId);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ HELPER FUNCTIONS ============

function convertToIDoc(planData) {
    return {
        IDOC: {
            EDI_DC40: {
                TABNAM: 'EDI_DC40',
                MANDT: '100',
                DOCNUM: planData.planId,
                IDOCTYP: 'ZLOGISTICS_PLAN',
                MESTYP: 'ZLOGPLAN',
                SNDPOR: 'STEELLOG',
                SNDPRT: 'LS',
                SNDPRN: 'LOGISTICS',
                RCVPOR: 'SAPPORT',
                RCVPRT: 'LS',
                RCVPRN: 'SAPERP',
                CREDAT: new Date().toISOString().split('T')[0].replace(/-/g, ''),
                CRETIM: new Date().toISOString().split('T')[1].substring(0, 6).replace(/:/g, '')
            },
            E1LOGPLAN: {
                PLAN_ID: planData.planId,
                PLAN_DATE: planData.timestamp,
                TOTAL_CARGO: planData.totalCargo || 0,
                TOTAL_COST: planData.totalCost || 0,
                E1VESSEL: (planData.vessels || []).map(v => ({
                    VESSEL_ID: v.vesselId,
                    VESSEL_NAME: v.name,
                    CARGO_QTY: v.cargoQuantity,
                    PORT_CODE: v.port
                })),
                E1ALLOC: (planData.allocations || []).map(a => ({
                    ALLOC_ID: a.id,
                    VESSEL_ID: a.vesselId,
                    PLANT_CODE: a.plantCode,
                    QUANTITY: a.quantity
                }))
            }
        }
    };
}

function convertToBAPI(planData) {
    return {
        BAPI_LOGISTICS_PLAN_CREATE: {
            PLAN_HEADER: {
                PLAN_ID: planData.planId,
                PLAN_DATE: planData.timestamp,
                CREATED_BY: 'LOGISTICS_SYSTEM',
                STATUS: 'NEW'
            },
            PLAN_ITEMS: (planData.allocations || []).map((a, idx) => ({
                ITEM_NO: idx + 1,
                VESSEL_ID: a.vesselId,
                PLANT_CODE: a.plantCode,
                QUANTITY: a.quantity,
                UNIT: 'MT'
            })),
            RETURN: []
        }
    };
}

module.exports = router;
