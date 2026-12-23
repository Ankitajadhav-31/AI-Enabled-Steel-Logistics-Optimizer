/**
 * ETL Service
 * 
 * Handles parsing, validation, transformation, and application of external data
 */

const XLSX = require('xlsx');
const csv = require('csv-parser');
const { Readable } = require('stream');
const moment = require('moment');
const crypto = require('crypto');

const ExternalImport = require('../models/ExternalImport');
const ImportAudit = require('../models/ImportAudit');
const MappingProfile = require('../models/MappingProfile');
const StockLot = require('../models/StockLot');

class ETLService {
    /**
     * Parse file buffer into rows
     * @param {Buffer} fileBuffer - File content
     * @param {String} fileType - 'CSV' or 'XLSX'
     * @param {Object} options - Parsing options
     * @returns {Promise<Array>} Array of row objects
     */
    async parseFile(fileBuffer, fileType, options = {}) {
        try {
            if (fileType === 'XLSX') {
                return await this.parseXLSX(fileBuffer, options);
            } else if (fileType === 'CSV') {
                return await this.parseCSV(fileBuffer, options);
            } else {
                throw new Error(`Unsupported file type: ${fileType}`);
            }
        } catch (error) {
            throw new Error(`File parsing error: ${error.message}`);
        }
    }

    /**
     * Parse XLSX file
     */
    async parseXLSX(fileBuffer, options = {}) {
        const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
        const sheetName = options.sheetName || workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        if (!worksheet) {
            throw new Error(`Sheet "${sheetName}" not found`);
        }

        // Convert to JSON with header normalization
        const rows = XLSX.utils.sheet_to_json(worksheet, {
            raw: false,
            defval: null
        });

        // Normalize headers (trim, lowercase for matching)
        return rows.map(row => this.normalizeRowHeaders(row));
    }

    /**
     * Parse CSV file
     */
    async parseCSV(fileBuffer, options = {}) {
        return new Promise((resolve, reject) => {
            const rows = [];
            const stream = Readable.from(fileBuffer);

            stream
                .pipe(csv({
                    separator: options.delimiter || ',',
                    skipLines: options.skipLines || 0
                }))
                .on('data', (row) => {
                    rows.push(this.normalizeRowHeaders(row));
                })
                .on('end', () => {
                    resolve(rows);
                })
                .on('error', (error) => {
                    reject(error);
                });
        });
    }

    /**
     * Normalize row headers (trim whitespace, handle case)
     */
    normalizeRowHeaders(row) {
        const normalized = {};
        for (const [key, value] of Object.entries(row)) {
            const normalizedKey = key.trim();
            normalized[normalizedKey] = value;
        }
        return normalized;
    }

    /**
     * Validate rows against mapping profile
     * @param {Array} rows - Parsed rows
     * @param {Object} mappingProfile - MappingProfile document
     * @param {String} importId - Import ID for audit logging
     * @returns {Object} { validRows, invalidRows, errors }
     */
    async validateRows(rows, mappingProfile, importId) {
        const validRows = [];
        const invalidRows = [];
        const errors = [];

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const rowNumber = i + 1;

            try {
                // Map source columns to target fields
                const mappedRow = this.mapRow(row, mappingProfile.columnMap);

                // Validate using profile rules
                const validationErrors = mappingProfile.validateMapping(mappedRow);

                if (validationErrors.length > 0) {
                    invalidRows.push({ rowNumber, row: mappedRow, errors: validationErrors });

                    validationErrors.forEach(err => {
                        errors.push({
                            row: rowNumber,
                            code: err.code,
                            message: err.message,
                            field: err.field
                        });
                    });

                    // Log validation error
                    await ImportAudit.logEvent(
                        importId,
                        'ROW_ERROR',
                        `Row ${rowNumber}: ${validationErrors.map(e => e.message).join(', ')}`,
                        { rowNumber, errors: validationErrors },
                        'ERROR'
                    );
                } else {
                    validRows.push({ rowNumber, row: mappedRow });
                }
            } catch (error) {
                invalidRows.push({ rowNumber, row, errors: [{ code: 'MAPPING_ERROR', message: error.message }] });
                errors.push({
                    row: rowNumber,
                    code: 'MAPPING_ERROR',
                    message: error.message
                });

                await ImportAudit.logEvent(
                    importId,
                    'ROW_ERROR',
                    `Row ${rowNumber}: Mapping error - ${error.message}`,
                    { rowNumber, error: error.message },
                    'ERROR'
                );
            }
        }

        return { validRows, invalidRows, errors };
    }

    /**
     * Map source row to target fields using column map
     */
    mapRow(sourceRow, columnMap) {
        const mappedRow = {};

        for (const [sourceCol, targetField] of columnMap) {
            if (sourceRow.hasOwnProperty(sourceCol)) {
                mappedRow[targetField] = sourceRow[sourceCol];
            }
        }

        return mappedRow;
    }

    /**
     * Transform row data according to mapping profile transforms
     * @param {Object} row - Mapped row
     * @param {Map} transforms - Transform rules
     * @returns {Object} Transformed row
     */
    transformRow(row, transforms) {
        const transformed = { ...row };

        for (const [field, transform] of transforms) {
            if (transformed[field] !== undefined && transformed[field] !== null) {
                try {
                    transformed[field] = this.applyTransform(transformed[field], transform);
                } catch (error) {
                    console.error(`Transform error for field ${field}:`, error.message);
                    // Keep original value on transform error
                }
            } else if (transform.default !== undefined) {
                transformed[field] = transform.default;
            }
        }

        return transformed;
    }

    /**
     * Apply individual transform
     */
    applyTransform(value, transform) {
        switch (transform.type) {
            case 'date':
                return this.transformDate(value, transform.format);

            case 'number':
                return this.transformNumber(value, transform.options);

            case 'string':
                return this.transformString(value, transform.options);

            case 'enum':
                return this.transformEnum(value, transform.options);

            case 'boolean':
                return this.transformBoolean(value);

            case 'unit_conversion':
                return this.transformUnitConversion(value, transform.options);

            default:
                return value;
        }
    }

    /**
     * Transform date with multiple format support
     */
    transformDate(value, format) {
        // Handle Excel serial dates
        if (typeof value === 'number' && value > 25569) {
            const excelEpoch = new Date(1899, 11, 30);
            const date = new Date(excelEpoch.getTime() + value * 86400000);
            return date.toISOString();
        }

        // Try parsing with moment
        const formats = format ? [format] : [
            'YYYY-MM-DD',
            'DD/MM/YYYY',
            'MM/DD/YYYY',
            'DD-MM-YYYY',
            'YYYY/MM/DD',
            moment.ISO_8601
        ];

        const parsed = moment(value, formats, true);
        if (parsed.isValid()) {
            return parsed.toISOString();
        }

        throw new Error(`Invalid date format: ${value}`);
    }

    /**
     * Transform number (handle separators, decimals)
     */
    transformNumber(value, options = {}) {
        if (typeof value === 'number') return value;

        // Remove thousand separators and convert
        const cleaned = String(value).replace(/,/g, '');
        const num = parseFloat(cleaned);

        if (isNaN(num)) {
            throw new Error(`Invalid number: ${value}`);
        }

        // Apply rounding if specified
        if (options.decimals !== undefined) {
            return parseFloat(num.toFixed(options.decimals));
        }

        return num;
    }

    /**
     * Transform string (trim, case, normalize)
     */
    transformString(value, options = {}) {
        let str = String(value).trim();

        if (options.case === 'upper') {
            str = str.toUpperCase();
        } else if (options.case === 'lower') {
            str = str.toLowerCase();
        }

        // Grade normalization
        if (options.normalizeGrade) {
            str = this.normalizeGrade(str);
        }

        return str;
    }

    /**
     * Normalize grade codes (PCI6, PCI-6, pci 6 -> PCI-6)
     */
    normalizeGrade(grade) {
        const gradeMap = {
            'PCI6': 'PCI-6',
            'PCI 6': 'PCI-6',
            'pci6': 'PCI-6',
            'pci-6': 'PCI-6',
            'PCI5': 'PCI-5',
            'PCI 5': 'PCI-5',
            'pci5': 'PCI-5',
            'pci-5': 'PCI-5',
            'PCI4': 'PCI-4',
            'PCI 4': 'PCI-4',
            'pci4': 'PCI-4',
            'pci-4': 'PCI-4',
            'LIM52': 'LIM-52',
            'LIM 52': 'LIM-52',
            'lim52': 'LIM-52',
            'lim-52': 'LIM-52',
            'LIM50': 'LIM-50',
            'LIM 50': 'LIM-50',
            'lim50': 'LIM-50',
            'lim-50': 'LIM-50'
        };

        return gradeMap[grade] || grade;
    }

    /**
     * Transform enum (map values)
     */
    transformEnum(value, options = {}) {
        if (options.map && options.map[value]) {
            return options.map[value];
        }
        return value;
    }

    /**
     * Transform boolean
     */
    transformBoolean(value) {
        if (typeof value === 'boolean') return value;

        const str = String(value).toLowerCase().trim();
        return ['true', 'yes', '1', 'y'].includes(str);
    }

    /**
     * Transform unit conversion (kg -> tons, etc.)
     */
    transformUnitConversion(value, options = {}) {
        const num = this.transformNumber(value);

        if (options.from === 'kg' && options.to === 'tons') {
            return num / 1000;
        }

        if (options.from === 'tons' && options.to === 'kg') {
            return num * 1000;
        }

        return num;
    }

    /**
     * Apply validated rows to target model
     * @param {Array} validRows - Validated rows
     * @param {Object} mappingProfile - MappingProfile document
     * @param {String} importId - Import ID
     * @returns {Promise<Object>} { created, updated, skipped, errors }
     */
    async applyRows(validRows, mappingProfile, importId) {
        const results = {
            created: 0,
            updated: 0,
            skipped: 0,
            errors: []
        };

        const Model = this.getTargetModel(mappingProfile.targetModel);

        for (const { rowNumber, row } of validRows) {
            try {
                // Apply transforms
                const transformedRow = this.transformRow(row, mappingProfile.transforms);

                // Add import tracking
                transformedRow.sourceImportId = importId;
                transformedRow.sourceRowId = String(rowNumber);

                // Handle deduplication
                const dedupeResult = await this.handleDedupe(
                    Model,
                    transformedRow,
                    mappingProfile.dedupeFields,
                    mappingProfile.dedupeStrategy
                );

                if (dedupeResult.action === 'SKIP') {
                    results.skipped++;
                    await ImportAudit.logEvent(
                        importId,
                        'DEDUPE_SKIP',
                        `Row ${rowNumber}: Skipped duplicate`,
                        { rowNumber, dedupeKey: dedupeResult.dedupeKey },
                        'INFO'
                    );
                } else if (dedupeResult.action === 'UPDATE') {
                    await Model.findByIdAndUpdate(dedupeResult.documentId, transformedRow);
                    results.updated++;
                    await ImportAudit.logEvent(
                        importId,
                        'APPLY',
                        `Row ${rowNumber}: Updated existing document`,
                        { rowNumber, documentId: dedupeResult.documentId },
                        'SUCCESS'
                    );
                } else {
                    // CREATE
                    const doc = await Model.create(transformedRow);
                    results.created++;
                    await ImportAudit.logEvent(
                        importId,
                        'APPLY',
                        `Row ${rowNumber}: Created new document`,
                        { rowNumber, documentId: doc._id },
                        'SUCCESS'
                    );
                }
            } catch (error) {
                results.errors.push({
                    row: rowNumber,
                    code: 'APPLY_ERROR',
                    message: error.message
                });

                await ImportAudit.logEvent(
                    importId,
                    'ROW_ERROR',
                    `Row ${rowNumber}: Apply error - ${error.message}`,
                    { rowNumber, error: error.message },
                    'ERROR'
                );
            }
        }

        return results;
    }

    /**
     * Handle deduplication logic
     */
    async handleDedupe(Model, row, dedupeFields, strategy) {
        if (!dedupeFields || dedupeFields.length === 0) {
            return { action: 'CREATE' };
        }

        // Build dedupe query
        const query = {};
        for (const field of dedupeFields) {
            if (row[field] !== undefined) {
                query[field] = row[field];
            }
        }

        if (Object.keys(query).length === 0) {
            return { action: 'CREATE' };
        }

        // Check for existing document
        const existing = await Model.findOne(query);

        if (!existing) {
            return { action: 'CREATE' };
        }

        // Handle based on strategy
        if (strategy === 'SKIP') {
            return {
                action: 'SKIP',
                documentId: existing._id,
                dedupeKey: JSON.stringify(query)
            };
        } else if (strategy === 'UPDATE') {
            return {
                action: 'UPDATE',
                documentId: existing._id,
                dedupeKey: JSON.stringify(query)
            };
        } else if (strategy === 'ERROR') {
            throw new Error(`Duplicate found: ${JSON.stringify(query)}`);
        }

        return { action: 'CREATE' };
    }

    /**
     * Get target model by name
     */
    getTargetModel(modelName) {
        const models = {
            'StockLot': StockLot
            // Add other models as needed
        };

        const Model = models[modelName];
        if (!Model) {
            throw new Error(`Unknown target model: ${modelName}`);
        }

        return Model;
    }

    /**
     * Preview import (parse + validate but don't apply)
     * @param {Buffer} fileBuffer - File content
     * @param {String} fileType - File type
     * @param {Object} mappingProfile - MappingProfile document
     * @param {Number} previewLimit - Max rows to preview
     * @returns {Promise<Object>} Preview data
     */
    async previewImport(fileBuffer, fileType, mappingProfile, previewLimit = 100) {
        // Parse file
        const rows = await this.parseFile(fileBuffer, fileType);

        // Create temporary import ID for audit
        const tempImportId = `PREVIEW-${Date.now()}`;

        // Validate rows
        const { validRows, invalidRows, errors } = await this.validateRows(
            rows.slice(0, previewLimit),
            mappingProfile,
            tempImportId
        );

        // Transform valid rows for preview
        const transformedRows = validRows.map(({ rowNumber, row }) => ({
            rowNumber,
            row: this.transformRow(row, mappingProfile.transforms)
        }));

        return {
            totalRows: rows.length,
            previewRows: transformedRows.slice(0, 50),
            validCount: validRows.length,
            invalidCount: invalidRows.length,
            errors: errors.slice(0, 100),
            invalidRows: invalidRows.slice(0, 20)
        };
    }

    /**
     * Generate import report
     * @param {String} importId - Import ID
     * @returns {Promise<Object>} Report data
     */
    async generateImportReport(importId) {
        const importDoc = await ExternalImport.findOne({ importId })
            .populate('mappingProfileId', 'name targetModel');

        if (!importDoc) {
            throw new Error('Import not found');
        }

        const auditTrail = await ImportAudit.getAuditTrail(importId);
        const errorSummary = await ImportAudit.getErrorSummary(importId);

        return {
            import: importDoc,
            auditTrail,
            errorSummary,
            summary: {
                totalRows: importDoc.rowCount,
                accepted: importDoc.acceptedCount,
                rejected: importDoc.rejectedCount,
                successRate: importDoc.successRate,
                status: importDoc.status,
                processingTime: importDoc.processingTime
            }
        };
    }
}

module.exports = new ETLService();
