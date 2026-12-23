/**
 * AI Predictor Service
 * 
 * Node.js wrapper for AI prediction models.
 * Calls Python inference scripts via subprocess.
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const NodeCache = require('node-cache');

// Cache predictions for 10 minutes
const predictionCache = new NodeCache({ stdTTL: 600, checkperiod: 120 });

const PYTHON_CMD = process.platform === 'win32' ? 'python' : 'python3';
const INFER_SCRIPT = path.join(__dirname, 'ai_infer.py');
// Go up from server/src/services/aiPredictor to project root
const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const MODEL_DIR = path.join(PROJECT_ROOT, 'models', 'ai');
const TRAINING_SCRIPT = path.join(__dirname, 'aiModelTrainer.py');
const DATA_DIR = path.join(PROJECT_ROOT, 'server', 'data', 'ai_training');

class AIPredictorService {
    constructor() {
        this.modelDir = MODEL_DIR;
        this.trainingInProgress = false;
    }

    /**
     * Generate cache key for prediction
     */
    getCacheKey(type, input) {
        const key = `${type}:${JSON.stringify(input)}`;
        return key;
    }

    /**
     * Call Python inference script
     */
    async callPythonInference(modelType, inputData) {
        return new Promise((resolve, reject) => {
            const inputJson = JSON.stringify(inputData);

            const args = [
                INFER_SCRIPT,
                '--model-type', modelType,
                '--input', inputJson,
                '--model-dir', this.modelDir
            ];

            const process = spawn(PYTHON_CMD, args, {
                cwd: PROJECT_ROOT
            });

            let stdout = '';
            let stderr = '';

            process.stdout.on('data', (data) => {
                stdout += data.toString();
            });

            process.stderr.on('data', (data) => {
                stderr += data.toString();
            });

            process.on('close', (code) => {
                if (code === 0) {
                    try {
                        const result = JSON.parse(stdout.trim());
                        if (result.error) {
                            reject(new Error(result.error));
                        } else {
                            resolve(result);
                        }
                    } catch (e) {
                        reject(new Error(`Failed to parse Python output: ${stdout}`));
                    }
                } else {
                    reject(new Error(`Python process exited with code ${code}: ${stderr}`));
                }
            });

            process.on('error', (err) => {
                reject(new Error(`Failed to spawn Python process: ${err.message}`));
            });
        });
    }

    /**
     * Predict pre-berthing delay
     * @param {Object} input - Vessel and port data
     * @returns {Promise<Object>} Prediction result
     */
    async predictDelay(input) {
        const cacheKey = this.getCacheKey('delay', input);

        // Check cache
        const cached = predictionCache.get(cacheKey);
        if (cached) {
            return { ...cached, fromCache: true };
        }

        try {
            // Prepare features
            const features = {
                parcelTons: input.parcelTons || 50000,
                vesselType: input.vesselType || 'CAPE',
                prevPortDelayHours: input.prevPortDelayHours || 0,
                berthOccupancyPct: input.berthOccupancyPct || 0.7,
                portCongestionScore: input.portCongestionScore || 0.6,
                avgDischargeRateTpd: input.avgDischargeRateTpd || 12000,
                craneAvailabilityPct: input.craneAvailabilityPct || 0.9,
                month: input.month || new Date().getMonth() + 1,
                dayOfWeek: input.dayOfWeek || new Date().getDay(),
                windMaxKts_24h: input.windMaxKts_24h || 0,
                waveMaxM_24h: input.waveMaxM_24h || 0,
                visibilityAvgKm_24h: input.visibilityAvgKm_24h || 10
            };

            const result = await this.callPythonInference('delay', features);

            // Cache result
            predictionCache.set(cacheKey, result);

            return { ...result, fromCache: false };
        } catch (error) {
            console.error('Delay prediction error:', error);

            // Fallback to simple heuristic
            return this.fallbackDelayPrediction(input);
        }
    }

    /**
     * Predict demurrage cost
     * @param {Object} input - Vessel, voyage, and cost data
     * @returns {Promise<Object>} Prediction result
     */
    async predictDemurrage(input) {
        const cacheKey = this.getCacheKey('demurrage', input);

        const cached = predictionCache.get(cacheKey);
        if (cached) {
            return { ...cached, fromCache: true };
        }

        try {
            const features = {
                predictedWaitHours: input.predictedWaitHours || 10,
                parcelTons: input.parcelTons || 50000,
                vesselType: input.vesselType || 'CAPE',
                berthOccupancyPct: input.berthOccupancyPct || 0.7,
                portCongestionScore: input.portCongestionScore || 0.6
            };

            const result = await this.callPythonInference('demurrage', features);

            predictionCache.set(cacheKey, result);

            return { ...result, fromCache: false };
        } catch (error) {
            console.error('Demurrage prediction error:', error);

            return this.fallbackDemurragePrediction(input);
        }
    }

    /**
     * Batch prediction for optimizer
     * @param {Array} legs - Array of vessel legs
     * @returns {Promise<Array>} Array of predictions
     */
    async predictBatch(legs) {
        const results = await Promise.all(
            legs.map(async (leg) => {
                try {
                    const delayPred = await this.predictDelay(leg);
                    const demurragePred = await this.predictDemurrage({
                        ...leg,
                        predictedWaitHours: delayPred.predictedWaitHours
                    });

                    return {
                        legId: leg.legId || leg.voyageNo,
                        delay: delayPred,
                        demurrage: demurragePred,
                        success: true
                    };
                } catch (error) {
                    return {
                        legId: leg.legId || leg.voyageNo,
                        error: error.message,
                        success: false
                    };
                }
            })
        );

        return results;
    }

    /**
     * Trigger model training
     * @returns {Promise<Object>} Training job info
     */
    async train() {
        if (this.trainingInProgress) {
            return {
                success: false,
                message: 'Training already in progress'
            };
        }

        this.trainingInProgress = true;
        const jobId = `TRAIN-${Date.now()}`;

        return new Promise((resolve, reject) => {
            const args = [
                TRAINING_SCRIPT,
                '--all',
                '--data-dir', DATA_DIR,
                '--outdir', this.modelDir
            ];

            console.log(`[AI] Starting training job ${jobId}`);
            console.log(`[AI] Command: ${PYTHON_CMD} ${args.join(' ')}`);

            const process = spawn(PYTHON_CMD, args);

            let stdout = '';
            let stderr = '';

            process.stdout.on('data', (data) => {
                stdout += data.toString();
                console.log(`[AI Training] ${data.toString().trim()}`);
            });

            process.stderr.on('data', (data) => {
                stderr += data.toString();
                console.error(`[AI Training Error] ${data.toString().trim()}`);
            });

            process.on('close', (code) => {
                this.trainingInProgress = false;

                if (code === 0) {
                    // Clear prediction cache after training
                    predictionCache.flushAll();

                    resolve({
                        success: true,
                        jobId,
                        message: 'Training completed successfully',
                        output: stdout
                    });
                } else {
                    reject(new Error(`Training failed with code ${code}: ${stderr}`));
                }
            });

            process.on('error', (err) => {
                this.trainingInProgress = false;
                reject(new Error(`Failed to start training: ${err.message}`));
            });

            // Return immediately with job ID
            resolve({
                success: true,
                jobId,
                message: 'Training started',
                estimatedTime: '2-5 minutes'
            });
        });
    }

    /**
     * Get model registry
     * @returns {Array} List of trained models
     */
    getModelRegistry() {
        const registryPath = path.join(this.modelDir, 'registry.json');

        if (!fs.existsSync(registryPath)) {
            return [];
        }

        try {
            const content = fs.readFileSync(registryPath, 'utf-8');
            return JSON.parse(content);
        } catch (error) {
            console.error('Error reading model registry:', error);
            return [];
        }
    }

    /**
     * Evaluate model on historical data
     * @param {String} modelVersion - Model version to evaluate
     * @returns {Promise<Object>} Evaluation metrics
     */
    async evaluate(modelVersion) {
        // Load historical data
        const historyPath = path.join(DATA_DIR, 'portDelayHistory.json');

        if (!fs.existsSync(historyPath)) {
            return { error: 'No historical data found' };
        }

        const history = JSON.parse(fs.readFileSync(historyPath, 'utf-8'));

        const predictions = [];
        const actuals = [];

        for (const record of history) {
            try {
                const pred = await this.predictDelay(record);
                predictions.push(pred.predictedWaitHours);
                actuals.push(record.waitHours);
            } catch (error) {
                // Skip failed predictions
            }
        }

        if (predictions.length === 0) {
            return { error: 'No predictions generated' };
        }

        // Calculate metrics
        const mae = this.calculateMAE(actuals, predictions);
        const rmse = this.calculateRMSE(actuals, predictions);

        return {
            modelVersion,
            sampleSize: predictions.length,
            mae,
            rmse,
            predictions: predictions.slice(0, 10),
            actuals: actuals.slice(0, 10)
        };
    }

    /**
     * Fallback delay prediction using simple heuristics
     */
    fallbackDelayPrediction(input) {
        let baseDelay = 8; // Base delay in hours

        // Adjust based on congestion
        if (input.berthOccupancyPct > 0.8) baseDelay += 6;
        else if (input.berthOccupancyPct > 0.6) baseDelay += 3;

        // Adjust based on vessel type
        if (input.vesselType === 'CAPE') baseDelay += 2;

        // Adjust based on weather
        if (input.windMaxKts_24h > 30) baseDelay += 4;
        if (input.waveMaxM_24h > 2) baseDelay += 3;

        const riskBand = baseDelay < 8 ? 'LOW' : baseDelay < 16 ? 'MEDIUM' : 'HIGH';

        return {
            predictedWaitHours: baseDelay,
            riskBand,
            featureImportance: [],
            modelVersion: 'fallback-heuristic',
            confidence: 0.5,
            approxReason: 'Prediction based on heuristic rules (model not available)',
            fromCache: false
        };
    }

    /**
     * Fallback demurrage prediction
     */
    fallbackDemurragePrediction(input) {
        const waitHours = input.predictedWaitHours || 10;
        const demurrageRate = input.demurrageRateUsdPerDay || 18000;

        // Simple calculation: excess hours * daily rate / 24
        const excessHours = Math.max(0, waitHours - 6); // Assume 6 hours free time
        const demurrageUsd = (excessHours / 24) * demurrageRate;

        return {
            expectedDemurrageUsd: Math.round(demurrageUsd),
            expectedDemurrageInr: Math.round(demurrageUsd * 83.2),
            featureImportance: [],
            modelVersion: 'fallback-heuristic',
            confidence: 0.5,
            approxReason: 'Estimate based on simple calculation (model not available)',
            fromCache: false
        };
    }

    /**
     * Calculate Mean Absolute Error
     */
    calculateMAE(actuals, predictions) {
        const sum = actuals.reduce((acc, actual, i) => {
            return acc + Math.abs(actual - predictions[i]);
        }, 0);
        return sum / actuals.length;
    }

    /**
     * Calculate Root Mean Squared Error
     */
    calculateRMSE(actuals, predictions) {
        const sum = actuals.reduce((acc, actual, i) => {
            return acc + Math.pow(actual - predictions[i], 2);
        }, 0);
        return Math.sqrt(sum / actuals.length);
    }
}

module.exports = new AIPredictorService();
