/**
 * SAP Connector Service
 * 
 * Handles SAP OData pulls and RFC connections (stub)
 */

const axios = require('axios');
const SAPConnectorConfig = require('../models/SAPConnectorConfig');
const ImportAudit = require('../models/ImportAudit');

class SAPConnector {
    /**
     * Pull data from SAP OData service
     * @param {Object} connectorConfig - SAPConnectorConfig document
     * @param {Object} options - Pull options (filters, date range, etc.)
     * @returns {Promise<Array>} Array of records
     */
    async pullOData(connectorConfig, options = {}) {
        try {
            const credentials = connectorConfig.getCredentials();
            const url = this.buildODataUrl(connectorConfig, options);

            console.log(`Pulling from SAP OData: ${url}`);

            // Build request config
            const requestConfig = {
                method: 'GET',
                url,
                timeout: connectorConfig.pullConfig?.timeout || 30000,
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                }
            };

            // Add authentication
            if (connectorConfig.authType === 'BASIC') {
                requestConfig.auth = {
                    username: credentials.username,
                    password: credentials.password
                };
            } else if (connectorConfig.authType === 'API_KEY') {
                requestConfig.headers['Authorization'] = `Bearer ${credentials.apiKey}`;
            } else if (connectorConfig.authType === 'OAUTH2') {
                const token = await this.getOAuth2Token(credentials);
                requestConfig.headers['Authorization'] = `Bearer ${token}`;
            }

            // Make request
            const response = await axios(requestConfig);

            // Extract data from OData response
            const data = this.extractODataResults(response.data);

            console.log(`Successfully pulled ${data.length} records from SAP`);

            return data;

        } catch (error) {
            console.error('SAP OData pull error:', error.message);
            throw new Error(`SAP OData pull failed: ${error.message}`);
        }
    }

    /**
     * Build OData URL with filters
     */
    buildODataUrl(connectorConfig, options = {}) {
        let url = connectorConfig.baseUrl;

        // Add entity set if not in base URL
        if (connectorConfig.entitySet && !url.includes(connectorConfig.entitySet)) {
            url = `${url}/${connectorConfig.entitySet}`;
        }

        const params = [];

        // Add incremental filter if configured
        if (connectorConfig.pullConfig?.incrementalField && connectorConfig.lastSuccessAt) {
            const field = connectorConfig.pullConfig.incrementalField;
            const lastPull = connectorConfig.lastSuccessAt.toISOString();
            params.push(`$filter=${field} gt datetime'${lastPull}'`);
        }

        // Add date range filters from options
        if (options.fromDate) {
            const fromDate = new Date(options.fromDate).toISOString();
            params.push(`$filter=CreatedAt ge datetime'${fromDate}'`);
        }

        if (options.toDate) {
            const toDate = new Date(options.toDate).toISOString();
            params.push(`$filter=CreatedAt le datetime'${toDate}'`);
        }

        // Add custom filters from config
        if (connectorConfig.pullConfig?.filters) {
            for (const [key, value] of connectorConfig.pullConfig.filters) {
                params.push(`$filter=${key} eq '${value}'`);
            }
        }

        // Add top/skip for pagination
        const batchSize = connectorConfig.pullConfig?.batchSize || 1000;
        params.push(`$top=${batchSize}`);

        if (options.skip) {
            params.push(`$skip=${options.skip}`);
        }

        // Add format
        params.push('$format=json');

        if (params.length > 0) {
            url += '?' + params.join('&');
        }

        return url;
    }

    /**
     * Extract results from OData response
     */
    extractODataResults(responseData) {
        // OData v2 format
        if (responseData.d && responseData.d.results) {
            return responseData.d.results;
        }

        // OData v4 format
        if (responseData.value) {
            return responseData.value;
        }

        // Direct array
        if (Array.isArray(responseData)) {
            return responseData;
        }

        // Single object
        if (typeof responseData === 'object') {
            return [responseData];
        }

        return [];
    }

    /**
     * Get OAuth2 token
     */
    async getOAuth2Token(credentials) {
        try {
            const response = await axios.post(credentials.tokenUrl, {
                grant_type: 'client_credentials',
                client_id: credentials.clientId,
                client_secret: credentials.clientSecret
            });

            return response.data.access_token;
        } catch (error) {
            throw new Error(`OAuth2 token fetch failed: ${error.message}`);
        }
    }

    /**
     * Pull data from SAP RFC (stub implementation)
     * @param {Object} connectorConfig - SAPConnectorConfig document
     * @param {Object} options - Pull options
     * @returns {Promise<Array>} Array of records
     */
    async pullRFC(connectorConfig, options = {}) {
        // RFC implementation requires SAP NetWeaver RFC SDK
        // This is a stub for documentation purposes

        console.warn('SAP RFC connector is not yet implemented');
        console.warn('To implement RFC:');
        console.warn('1. Install node-rfc package: npm install node-rfc');
        console.warn('2. Install SAP NetWeaver RFC SDK');
        console.warn('3. Configure RFC connection parameters');
        console.warn('4. Implement RFC function module calls');

        throw new Error('SAP RFC connector not implemented. Use OData connector instead.');
    }

    /**
     * Test connection to SAP system
     * @param {Object} connectorConfig - SAPConnectorConfig document
     * @returns {Promise<Object>} Test result
     */
    async testConnection(connectorConfig) {
        try {
            if (connectorConfig.type === 'ODATA') {
                // Try to fetch metadata or a single record
                const url = `${connectorConfig.baseUrl}/$metadata`;
                const credentials = connectorConfig.getCredentials();

                const requestConfig = {
                    method: 'GET',
                    url,
                    timeout: 10000,
                    headers: {
                        'Accept': 'application/xml'
                    }
                };

                if (connectorConfig.authType === 'BASIC') {
                    requestConfig.auth = {
                        username: credentials.username,
                        password: credentials.password
                    };
                }

                await axios(requestConfig);

                return {
                    success: true,
                    message: 'Successfully connected to SAP OData service',
                    timestamp: new Date()
                };
            } else if (connectorConfig.type === 'RFC') {
                return {
                    success: false,
                    message: 'RFC connection test not implemented',
                    timestamp: new Date()
                };
            }
        } catch (error) {
            return {
                success: false,
                message: `Connection test failed: ${error.message}`,
                error: error.message,
                timestamp: new Date()
            };
        }
    }

    /**
     * Schedule import from SAP connector
     * @param {String} connectorId - Connector ID
     * @param {Object} options - Import options
     * @returns {Promise<Object>} Import result
     */
    async scheduleImport(connectorId, options = {}) {
        try {
            const connector = await SAPConnectorConfig.findOne({ connectorId })
                .populate('mappingProfileId');

            if (!connector) {
                throw new Error('Connector not found');
            }

            if (!connector.enabled) {
                throw new Error('Connector is disabled');
            }

            // Create import ID
            const importId = `SAP-${connectorId}-${Date.now()}`;

            // Log start
            await ImportAudit.logEvent(
                importId,
                'SAP_PULL',
                `Starting SAP pull from ${connector.name}`,
                { connectorId, options },
                'INFO'
            );

            // Pull data
            let data;
            if (connector.type === 'ODATA') {
                data = await this.pullOData(connector, options);
            } else if (connector.type === 'RFC') {
                data = await this.pullRFC(connector, options);
            }

            // Update connector last run
            await connector.updateLastRun(true);

            // Log success
            await ImportAudit.logEvent(
                importId,
                'SAP_PULL',
                `Successfully pulled ${data.length} records`,
                { connectorId, recordCount: data.length },
                'SUCCESS'
            );

            return {
                success: true,
                importId,
                recordCount: data.length,
                data
            };

        } catch (error) {
            console.error('Schedule import error:', error);

            // Update connector last run as failure
            const connector = await SAPConnectorConfig.findOne({ connectorId });
            if (connector) {
                await connector.updateLastRun(false, error.message);
            }

            // Log failure
            await ImportAudit.logEvent(
                `SAP-${connectorId}-${Date.now()}`,
                'SAP_PULL',
                `SAP pull failed: ${error.message}`,
                { connectorId, error: error.message },
                'ERROR'
            );

            throw error;
        }
    }

    /**
     * Get sample data for testing (mock SAP response)
     */
    getSampleODataResponse() {
        return {
            d: {
                results: [
                    {
                        MaterialCode: 'COAL_PCI6',
                        BatchNumber: 'BATCH-TEST-001',
                        PlantCode: 'PLANT_A',
                        StorageLocation: 'PARADIP_YARD',
                        BatchDate: '/Date(1707638400000)/',
                        QuantityTons: 25000,
                        UOM: 'TON',
                        SupplierBatchRef: 'SUP-BATCH-999',
                        SAPDocRef: 'MATDOC-TEST-001',
                        QCPass: true
                    }
                ]
            }
        };
    }
}

module.exports = new SAPConnector();
