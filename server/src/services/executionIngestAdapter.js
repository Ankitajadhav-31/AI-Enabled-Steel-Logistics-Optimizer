/**
 * Execution Ingest Adapter
 * Connectors for various execution data sources
 */

const ExecutionRecord = require('../models/ExecutionRecord');
const reconcileService = require('./reconcileService');
const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

class ExecutionIngestAdapter {
    constructor() {
        this.mappingPresets = {
            PORT_OPS: {
                recordId: 'record_id',
                vesselId: 'vessel_id',
                voyageNo: 'voyage_no',
                portCode: 'port_code',
                eventType: 'event_type',
                eventAt: 'event_time',
                measuredTons: 'measured_tons'
            },
            RAIL_OPS: {
                recordId: 'rake_id',
                portCode: 'origin_port',
                eventType: 'event_type',
                eventAt: 'event_time',
                measuredTons: 'tonnage'
            },
            VSL_TALLY: {
                recordId: 'tally_id',
                vesselId: 'vessel',
                voyageNo: 'voyage',
                portCode: 'port',
                eventType: 'event',
                eventAt: 'timestamp',
                measuredTons: 'tons'
            }
        };
    }

    /**
     * Parse CSV content
     */
    parseCSV(content, delimiter = ',') {
        const lines = content.trim().split('\n');
        const headers = lines[0].split(delimiter).map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));

        return lines.slice(1).map(line => {
            const values = line.split(delimiter);
            const obj = {};
            headers.forEach((header, i) => {
                obj[header] = values[i]?.trim();
            });
            return obj;
        });
    }

    /**
     * Parse XLSX content
     */
    parseXLSX(buffer) {
        const workbook = xlsx.read(buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        return xlsx.utils.sheet_to_json(sheet);
    }

    /**
     * Parse JSON content
     */
    parseJSON(content) {
        const data = JSON.parse(content);
        return Array.isArray(data) ? data : [data];
    }

    /**
     * Apply mapping to raw data
     */
    applyMapping(rawData, mapping, source) {
        return rawData.map((row, index) => {
            const record = {
                recordId: `${source}-${Date.now()}-${index}`,
                source,
                timestamp: new Date(),
                raw: row
            };

            Object.entries(mapping).forEach(([targetField, sourceField]) => {
                if (row[sourceField] !== undefined) {
                    let value = row[sourceField];

                    // Type conversions
                    if (targetField === 'eventAt' || targetField === 'timestamp') {
                        value = new Date(value);
                    } else if (targetField === 'measuredTons') {
                        value = parseFloat(value) || null;
                    }

                    record[targetField] = value;
                }
            });

            // Normalize event type
            if (record.eventType) {
                record.eventType = this.normalizeEventType(record.eventType);
            }

            return record;
        });
    }

    /**
     * Normalize event type to standard enum
     */
    normalizeEventType(eventType) {
        const normalized = eventType.toUpperCase().replace(/\s+/g, '_');
        const mapping = {
            'ARRIVAL': 'ARRIVAL',
            'ARRIVED': 'ARRIVAL',
            'BERTH': 'BERTH',
            'BERTHED': 'BERTH',
            'START_DISCHARGE': 'START_DISCHARGE',
            'DISCHARGE_START': 'START_DISCHARGE',
            'BEGIN_DISCHARGE': 'START_DISCHARGE',
            'END_DISCHARGE': 'END_DISCHARGE',
            'DISCHARGE_END': 'END_DISCHARGE',
            'COMPLETE_DISCHARGE': 'END_DISCHARGE',
            'DEPARTURE': 'DEPARTURE',
            'DEPARTED': 'DEPARTURE',
            'SAIL': 'DEPARTURE',
            'RAIL_LOAD': 'RAIL_LOAD',
            'RAKE_LOAD': 'RAIL_LOAD',
            'RAIL_UNLOAD': 'RAIL_UNLOAD',
            'RAKE_UNLOAD': 'RAIL_UNLOAD'
        };
        return mapping[normalized] || normalized;
    }

    /**
     * Ingest from CSV file
     */
    async ingestFromCSV(filePath, source, customMapping = null) {
        const content = fs.readFileSync(filePath, 'utf8');
        const rawData = this.parseCSV(content);
        const mapping = customMapping || this.mappingPresets[source] || {};
        const records = this.applyMapping(rawData, mapping, source);
        return await reconcileService.ingestExecutionRecords(records);
    }

    /**
     * Ingest from XLSX file
     */
    async ingestFromXLSX(filePath, source, customMapping = null) {
        const buffer = fs.readFileSync(filePath);
        const rawData = this.parseXLSX(buffer);
        const mapping = customMapping || this.mappingPresets[source] || {};
        const records = this.applyMapping(rawData, mapping, source);
        return await reconcileService.ingestExecutionRecords(records);
    }

    /**
     * Ingest from JSON file
     */
    async ingestFromJSON(filePath, source) {
        const content = fs.readFileSync(filePath, 'utf8');
        const records = this.parseJSON(content);
        records.forEach(r => { r.source = r.source || source; });
        return await reconcileService.ingestExecutionRecords(records);
    }

    /**
     * Ingest from HTTP/webhook payload
     */
    async ingestFromWebhook(payload, source) {
        const records = Array.isArray(payload) ? payload : [payload];
        records.forEach(r => { r.source = r.source || source; });
        return await reconcileService.ingestExecutionRecords(records);
    }

    /**
     * Ingest from raw content with auto-detection
     */
    async ingestFromContent(content, filename, source, customMapping = null) {
        let rawData;

        if (filename.endsWith('.json')) {
            rawData = this.parseJSON(content);
        } else if (filename.endsWith('.csv')) {
            rawData = this.parseCSV(content);
        } else if (filename.endsWith('.xlsx') || filename.endsWith('.xls')) {
            rawData = this.parseXLSX(Buffer.from(content));
        } else {
            // Try JSON first, then CSV
            try {
                rawData = this.parseJSON(content);
            } catch {
                rawData = this.parseCSV(content);
            }
        }

        const mapping = customMapping || this.mappingPresets[source] || {};
        const records = this.applyMapping(rawData, mapping, source);
        return await reconcileService.ingestExecutionRecords(records);
    }

    /**
     * Get mapping presets
     */
    getMappingPresets() {
        return this.mappingPresets;
    }

    /**
     * Validate records before ingestion
     */
    validateRecords(records) {
        const errors = [];
        const validRecords = [];

        records.forEach((record, index) => {
            const recordErrors = [];

            if (!record.eventType) {
                recordErrors.push('Missing eventType');
            }
            if (!record.eventAt) {
                recordErrors.push('Missing eventAt');
            }
            if (record.eventAt && isNaN(new Date(record.eventAt).getTime())) {
                recordErrors.push('Invalid eventAt date');
            }

            if (recordErrors.length > 0) {
                errors.push({ index, recordId: record.recordId, errors: recordErrors });
            } else {
                validRecords.push(record);
            }
        });

        return { validRecords, errors };
    }
}

module.exports = new ExecutionIngestAdapter();
