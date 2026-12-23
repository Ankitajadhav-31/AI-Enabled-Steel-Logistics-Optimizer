const axios = require('axios');
const Vessel = require('../models/Vessel');
const Port = require('../models/Port');
const Plant = require('../models/Plant');
const logger = require('../config/logger');

const OPTIMIZER_URL = process.env.OPTIMIZER_URL || 'http://localhost:5001';

class OptimizationService {
  /**
   * Run optimization for vessel-port-plant allocation
   * @param {Object} options - Optimization options
   * @returns {Promise<Object>} Optimization solution
   */
  async runOptimization(options = {}) {
    try {
      logger.info('Starting optimization process...');

      // 1. Fetch data from database
      logger.info('Fetching data from database...');
      const data = await this.prepareOptimizationData(options);
      logger.info('Data fetched successfully');

      // 1.5. Validate data before sending to Python
      this.validateOptimizationData(data);
      logger.info('Data validation passed');

      // 2. Call Python microservice
      logger.info(`Calling Python service at ${OPTIMIZER_URL}/api/optimize`);
      const response = await axios.post(`${OPTIMIZER_URL}/api/optimize`, {
        ...data,
        options: {
          timeLimit: options.timeLimit || 60,
          requireOptimal: options.requireOptimal || false
        }
      }, {
        timeout: 120000 // 2 minute timeout
      });

      logger.info('Received response from Python service');

      if (!response.data.success) {
        throw new Error(response.data.error || 'Optimization failed');
      }

      logger.info('Optimization completed successfully');
      return response.data.data;

    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        logger.error('Cannot connect to optimization service. Is it running on port 5001?');
        throw new Error('Optimization service unavailable. Please ensure the Python service is running.');
      }
      if (error.response) {
        logger.error('Python service error:', error.response.data);
        throw new Error(error.response.data.error || 'Optimization service error');
      }
      logger.error('Optimization failed:', error.message);
      logger.error('Error details:', error);
      throw error;
    }
  }

  /**
   * Prepare optimization data from database
   */
  async prepareOptimizationData(options) {
    // Fetch vessels (only active/sailing vessels)
    const vessels = await Vessel.find({
      status: { $in: ['in-transit', 'arrived', 'scheduled'] }
    });

    // Fetch all ports
    const ports = await Port.find({ isActive: true });

    // Fetch all plants
    const plants = await Plant.find({ isActive: true });

    // Validate data
    if (vessels.length === 0) {
      throw new Error('No vessels found in database. Please add vessels before running optimization.');
    }
    if (ports.length === 0) {
      throw new Error('No ports found in database. Please add ports before running optimization.');
    }
    if (plants.length === 0) {
      throw new Error('No plants found in database. Please add plants before running optimization.');
    }

    logger.info(`Found ${vessels.length} vessels, ${ports.length} ports, ${plants.length} plants`);

    // Transform to optimization format
    const data = {
      vessels: {},
      ports: {},
      plants: {},
      rakeCapacity: {},
      costTonne: {}
    };

    // Transform vessels (apply scenario options)
    vessels.forEach(vessel => {
      if (!vessel._id) {
        logger.warn('Vessel without _id found, skipping:', vessel);
        return;
      }

      // Apply fuel cost multiplier if provided
      const baseOceanFreight = vessel.costs?.oceanFreight || 0;
      const oceanFreight = options.fuelCostMultiplier ? baseOceanFreight * options.fuelCostMultiplier : baseOceanFreight;

      data.vessels[vessel._id.toString()] = {
        name: vessel.vesselName,
        vesselId: vessel.vesselCode,
        cargoQuantity: vessel.cargo?.quantity || 50000,
        cargoType: vessel.cargo?.type || 'coking-coal',
        maxPorts: 2,
        allowedPorts: ports.map(p => p._id.toString()),
        quality: {
          gcv: vessel.quality?.gcv || 6500,
          ash: vessel.quality?.ash || 12,
          sulfur: vessel.quality?.sulfur || 0.8
        },
        oceanFreight: oceanFreight,
        eta: vessel.eta
      };
    });

    // Transform ports (apply scenario options)
    ports.forEach(port => {
      if (!port._id) {
        logger.warn('Port without _id found, skipping:', port);
        return;
      }

      // Apply scenario modifications
      const baseDemurrageRate = port.charges?.demurrageRate || 15000;
      const baseOccupancy = port.currentStatus?.occupancy || 0;
      const basePortCharges = port.charges?.portCharges || 50;

      // Apply options if provided
      const demurrageRate = options.demurrageRate || baseDemurrageRate;
      const occupancy = options.portCongestion !== undefined ? options.portCongestion : baseOccupancy;
      const portCharges = options.fuelCostMultiplier ? basePortCharges * options.fuelCostMultiplier : basePortCharges;

      data.ports[port._id.toString()] = {
        name: port.name,
        code: port.code,
        capacity: {
          coal: port.capacity?.coal || 100000,
          limestone: port.capacity?.limestone || 50000
        },
        berths: port.berths,
        dischargingRate: {
          coal: port.dischargingRate?.coal || 5000,
          limestone: port.dischargingRate?.limestone || 3000
        },
        charges: {
          portCharges: portCharges,
          demurrageRate: demurrageRate,
          storageCharges: port.charges?.storageCharges || 5
        },
        currentStatus: {
          occupancy: occupancy,
          congestion: occupancy,
          avgWaitTime: options.weatherDelay ? (port.currentStatus?.avgWaitTime || 0) + (options.weatherDelay * 24) : (port.currentStatus?.avgWaitTime || 0),
          vesselsAtPort: port.currentStatus?.vesselsAtPort || 0,
          railRakesAvailable: port.currentStatus?.railRakesAvailable || 10
        }
      };
    });

    // Transform plants (apply scenario options)
    plants.forEach(plant => {
      if (!plant._id) {
        logger.warn('Plant without _id found, skipping:', plant);
        return;
      }

      // Apply plant capacity multiplier if provided
      const baseDemand = plant.minStock || 50000;
      const demand = options.plantCapacity ? baseDemand * (options.plantCapacity / 100) : baseDemand;

      data.plants[plant._id.toString()] = {
        name: plant.name,
        code: plant.code,
        demand: options.demand?.[plant._id.toString()] || demand,
        minStock: plant.minStock,
        maxStock: plant.maxStock,
        currentStock: plant.currentStock,
        dailyConsumption: plant.dailyConsumption || 3000,
        qualityRequirements: plant.qualityRequirements || {
          minGCV: 6500,
          maxAsh: 18,
          maxSulfur: 0.8
        },
        distanceFromPorts: plant.distanceFromPorts || {}
      };
    });

    // Calculate rake capacity (port-plant pairs)
    ports.forEach(port => {
      if (!port._id) return;
      plants.forEach(plant => {
        if (!plant._id) return;
        const portId = port._id.toString();
        const plantId = plant._id.toString();

        // Default rake capacity: 10 rakes * 4000 MT per rake
        const rakeCapacity = port.currentStatus?.railRakesAvailable || 10;
        data.rakeCapacity[`${portId},${plantId}`] = rakeCapacity * 4000;
      });
    });

    return data;
  }

  /**
   * Check if optimization service is available
   */
  async checkServiceHealth() {
    try {
      const response = await axios.get(`${OPTIMIZER_URL}/health`, {
        timeout: 5000
      });
      return response.data;
    } catch (error) {
      logger.error('Optimization service health check failed:', error.message);
      return {
        status: 'unavailable',
        error: error.message
      };
    }
  }

  /**
   * Run what-if analysis with different scenarios
   */
  async runWhatIfAnalysis(scenarios) {
    try {
      logger.info(`Starting what-if analysis with ${scenarios.length} scenarios`);

      // Prepare scenarios with data
      const scenariosWithData = await Promise.all(
        scenarios.map(async (scenario) => ({
          name: scenario.name,
          data: await this.prepareOptimizationData(scenario.options)
        }))
      );

      // Call Python microservice
      const response = await axios.post(`${OPTIMIZER_URL}/api/what-if`, {
        scenarios: scenariosWithData
      }, {
        timeout: 180000 // 3 minute timeout
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'What-if analysis failed');
      }

      // Transform results to match frontend expectations
      const transformedResults = response.data.data.map(result => {
        const solution = result.solution;
        const flows = solution.flows || [];

        // Calculate cost breakdown
        const portCharges = flows.reduce((sum, f) => sum + (f.costs?.portCharges || 0), 0);
        const railFreight = flows.reduce((sum, f) => sum + (f.costs?.railFreight || 0), 0);
        const demurrage = flows.reduce((sum, f) => sum + (f.costs?.demurrage || 0), 0);
        const fuelCost = flows.reduce((sum, f) => sum + (f.costs?.oceanFreight || 0), 0);

        return {
          name: result.scenarioName,
          totalCost: solution.objectiveCost || 0,
          deliveryTime: flows.length > 0 ? Math.max(...flows.map(f => f.transitTime || 15)) : 15,
          demurrage: demurrage,
          fuelCost: fuelCost,
          portCharges: portCharges,
          railFreight: railFreight,
          efficiency: solution.summary?.efficiency || 85,
          comparison: result.comparison
        };
      });

      logger.info(`What-if analysis completed with ${transformedResults.length} results`);
      return transformedResults;

    } catch (error) {
      logger.error('What-if analysis failed:', error.message);
      throw error;
    }
  }

  /**
   * Compare solution with baseline
   */
  compareWithBaseline(solution, baseline) {
    if (!baseline) return null;

    return {
      costDifference: solution.objectiveCost - baseline.objectiveCost,
      costPercentage: ((solution.objectiveCost - baseline.objectiveCost) / baseline.objectiveCost) * 100,
      timeDifference: solution.solveTime - baseline.solveTime
    };
  }

  /**
   * Validate optimization data before sending to Python service
   */
  validateOptimizationData(data) {
    // Check vessels
    if (!data.vessels || Object.keys(data.vessels).length === 0) {
      throw new Error('No vessels data available for optimization');
    }

    // Check ports
    if (!data.ports || Object.keys(data.ports).length === 0) {
      throw new Error('No ports data available for optimization');
    }

    // Check plants
    if (!data.plants || Object.keys(data.plants).length === 0) {
      throw new Error('No plants data available for optimization');
    }

    // Validate vessel data structure
    Object.entries(data.vessels).forEach(([id, vessel]) => {
      if (!vessel.cargoQuantity || vessel.cargoQuantity <= 0) {
        logger.warn(`Vessel ${id} has invalid cargo quantity: ${vessel.cargoQuantity}`);
      }
      if (!vessel.allowedPorts || vessel.allowedPorts.length === 0) {
        logger.warn(`Vessel ${id} has no allowed ports`);
      }
    });

    logger.info(`Validation passed: ${Object.keys(data.vessels).length} vessels, ${Object.keys(data.ports).length} ports, ${Object.keys(data.plants).length} plants`);
  }

  /**
   * Run AI-enhanced optimization with ML-predicted demurrage
   * @param {Object} options - Optimization options
   * @returns {Promise<Object>} AI-enhanced optimization solution
   */
  async runAIOptimization(options = {}) {
    try {
      logger.info('Starting AI-enhanced optimization process...');

      // 1. Fetch data from database
      const data = await this.prepareOptimizationData(options);

      // 2. Call Python microservice with AI endpoint
      logger.info(`Calling AI-enhanced optimization at ${OPTIMIZER_URL}/api/optimize-with-ai`);
      const response = await axios.post(`${OPTIMIZER_URL}/api/optimize-with-ai`, {
        ...data,
        options: {
          timeLimit: options.timeLimit || 60,
          requireOptimal: options.requireOptimal || false,
          useAIPredictions: true
        }
      }, {
        timeout: 180000 // 3 minute timeout for AI predictions
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'AI optimization failed');
      }

      logger.info(`AI-enhanced optimization completed. AI predictions used: ${response.data.aiPredictionsUsed || 0}`);
      return response.data.data;

    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        logger.error('Cannot connect to optimization service for AI optimization');
        throw new Error('Optimization service unavailable');
      }
      logger.error('AI optimization failed:', error.message);
      throw error;
    }
  }
}

module.exports = new OptimizationService();
