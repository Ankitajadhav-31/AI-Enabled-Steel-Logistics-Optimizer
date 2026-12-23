/**
 * ML Prediction Service
 * Integrates with Python ML API for vessel predictions
 */

const axios = require('axios');
const logger = require('../config/logger');

const ML_API_URL = process.env.ML_API_URL || 'http://localhost:5002';

class PredictionService {
  /**
   * Check if ML API is healthy
   */
  async checkHealth() {
    try {
      const response = await axios.get(`${ML_API_URL}/health`, {
        timeout: 5000
      });
      return response.data;
    } catch (error) {
      logger.error('ML API health check failed:', error.message);
      return { status: 'unhealthy', error: error.message };
    }
  }

  /**
   * Predict vessel delay at discharge port
   * @param {Object} vesselData - Vessel and port information
   * @returns {Object} Delay predictions with quantiles
   */
  async predictDelay(vesselData) {
    try {
      const response = await axios.post(
        `${ML_API_URL}/api/predict/delay`,
        vesselData,
        { timeout: 10000 }
      );

      if (response.data.success) {
        logger.info(`Delay prediction for vessel ${vesselData.vessel_id}: ${response.data.predictions.point_estimate}h`);
        return response.data.predictions;
      } else {
        throw new Error('Prediction failed');
      }
    } catch (error) {
      logger.error('Delay prediction error:', error.message);
      throw new Error(`ML prediction failed: ${error.message}`);
    }
  }

  /**
   * Predict demurrage risk and expected amount
   * @param {Object} vesselData - Vessel and port information
   * @returns {Object} Demurrage risk predictions
   */
  async predictDemurrageRisk(vesselData) {
    try {
      const response = await axios.post(
        `${ML_API_URL}/api/predict/demurrage-risk`,
        vesselData,
        { timeout: 10000 }
      );

      if (response.data.success) {
        logger.info(`Demurrage risk for vessel ${vesselData.vessel_id}: ${response.data.predictions.risk_score}/100`);
        return response.data.predictions;
      } else {
        throw new Error('Prediction failed');
      }
    } catch (error) {
      logger.error('Demurrage prediction error:', error.message);
      throw new Error(`ML prediction failed: ${error.message}`);
    }
  }

  /**
   * Predict total logistics cost
   * @param {Object} vesselData - Vessel and route information
   * @returns {Object} Cost predictions with breakdown
   */
  async predictCost(vesselData) {
    try {
      const response = await axios.post(
        `${ML_API_URL}/api/predict/cost`,
        vesselData,
        { timeout: 10000 }
      );

      if (response.data.success) {
        logger.info(`Cost prediction for vessel ${vesselData.vessel_id}: ₹${response.data.predictions.total_cost_inr.toLocaleString()}`);
        return response.data.predictions;
      } else {
        throw new Error('Prediction failed');
      }
    } catch (error) {
      logger.error('Cost prediction error:', error.message);
      throw new Error(`ML prediction failed: ${error.message}`);
    }
  }

  /**
   * Get all predictions in one call
   * @param {Object} vesselData - Complete vessel information
   * @returns {Object} All predictions (delay, demurrage, cost)
   */
  async predictAll(vesselData) {
    try {
      const response = await axios.post(
        `${ML_API_URL}/api/predict/all`,
        vesselData,
        { timeout: 15000 }
      );

      if (response.data.success) {
        logger.info(`All predictions for vessel ${vesselData.vessel_id} completed`);
        return response.data.predictions;
      } else {
        throw new Error('Prediction failed');
      }
    } catch (error) {
      logger.error('All predictions error:', error.message);
      throw new Error(`ML prediction failed: ${error.message}`);
    }
  }

  /**
   * Prepare vessel data for ML prediction
   * @param {Object} vessel - Vessel document from database
   * @param {Object} port - Port document from database
   * @returns {Object} Formatted data for ML API
   */
  prepareVesselData(vessel, port) {
    // Extract cargo data from new schema
    const cargoType = vessel.cargo?.type || vessel.cargoType || 'coking-coal';
    const cargoQuantity = vessel.cargo?.quantity || vessel.cargoQuantity || 70000;
    const supplier = vessel.cargo?.supplier || vessel.supplier || 'Unknown';

    // Calculate vessel age if not provided
    const vesselAge = vessel.vesselAge || 12;
    const dwt = vessel.dwt || cargoQuantity * 1.1; // Estimate DWT as 110% of cargo

    return {
      vessel_id: vessel.vesselCode || vessel.vesselId || vessel._id.toString(),
      discharge_port_code: port.code || port.portCode || 'INPBD',
      vessel_type: vessel.vesselType || 'Bulk Carrier',
      cargo_type: cargoType === 'coking-coal' ? 'Coking Coal' : cargoType,
      cargo_qty_mt: cargoQuantity,
      dwt: dwt,
      supplier: supplier,
      median_discharge_rate_mt_day: port.dischargingRate?.coal || port.capacity?.daily || 5000,
      mean_berth_occupancy_pct: port.currentStatus?.occupancy || port.congestion || 70,
      congestion_index: (port.currentStatus?.occupancy || port.congestion || 70) / 100,
      eta_hour: vessel.eta ? new Date(vessel.eta).getHours() : 10,
      eta_dayofweek: vessel.eta ? new Date(vessel.eta).getDay() : 3,
      eta_month: vessel.eta ? new Date(vessel.eta).getMonth() + 1 : 7,
      eta_quarter: vessel.eta ? Math.floor(new Date(vessel.eta).getMonth() / 3) + 1 : 3,
      is_weekend: vessel.eta ? [0, 6].includes(new Date(vessel.eta).getDay()) ? 1 : 0 : 0,
      vessel_age: vesselAge,
      vessel_age_category: this.getAgeCategory(vesselAge),
      congestion_category: this.getCongestionCategory(port.currentStatus?.occupancy || port.congestion || 70),
      cargo_per_dwt: cargoQuantity / dwt,
      preberthing_delay_hours: 0,
      total_delay_hours: 0,
      time_buffer_days: 2,
      laytime_allowed_days: vessel.laytimeAllowed || 5,
      demurrage_rate_usd_per_day: vessel.demurrageRate || vessel.costs?.demurrage || 25000,
      demurrage_days: 0
    };
  }

  /**
   * Get vessel age category
   */
  getAgeCategory(age) {
    if (age <= 5) return 'new';
    if (age <= 10) return 'medium';
    if (age <= 15) return 'old';
    return 'very_old';
  }

  /**
   * Get congestion category
   */
  getCongestionCategory(occupancy) {
    if (occupancy < 50) return 'low';
    if (occupancy < 70) return 'medium';
    if (occupancy < 85) return 'high';
    return 'critical';
  }
}

module.exports = new PredictionService();
