const Alert = require('../models/Alert');
const logger = require('../config/logger');

class AlertService {
  /**
   * Create a new alert
   */
  async createAlert(alertData) {
    try {
      const alert = await Alert.create(alertData);
      logger.info(`Alert created: ${alert.type} - ${alert.severity}`);
      return alert;
    } catch (error) {
      logger.error('Error creating alert:', error);
      throw error;
    }
  }

  /**
   * Create stock level alert
   */
  async createStockAlert(plant, material, currentStock, threshold) {
    const daysOfStock = currentStock / (plant.consumption[material].daily || 1);
    
    const severity = daysOfStock < 7 ? 'critical' : daysOfStock < 15 ? 'high' : 'medium';
    
    return this.createAlert({
      type: 'stock-level',
      severity,
      title: `Low ${material} stock at ${plant.name}`,
      message: `${material} stock at ${plant.name} is ${currentStock} MT (${Math.round(daysOfStock)} days). Threshold: ${threshold} MT.`,
      relatedPlant: plant._id,
      data: {
        material,
        currentStock,
        threshold,
        daysOfStock: Math.round(daysOfStock)
      }
    });
  }

  /**
   * Create vessel delay alert
   */
  async createVesselDelayAlert(vessel, expectedETA, actualETA) {
    const delayHours = Math.round((actualETA - expectedETA) / (1000 * 60 * 60));
    
    return this.createAlert({
      type: 'vessel-delay',
      severity: delayHours > 48 ? 'high' : 'medium',
      title: `Vessel ${vessel.name} delayed`,
      message: `Vessel ${vessel.name} is delayed by ${delayHours} hours. New ETA: ${actualETA.toLocaleString()}`,
      relatedVessel: vessel._id,
      data: {
        expectedETA,
        actualETA,
        delayHours
      }
    });
  }

  /**
   * Create port congestion alert
   */
  async createPortCongestionAlert(port, congestionLevel) {
    return this.createAlert({
      type: 'port-congestion',
      severity: congestionLevel > 80 ? 'critical' : 'high',
      title: `High congestion at ${port.name}`,
      message: `Port ${port.name} is experiencing ${congestionLevel}% congestion. Average wait time: ${port.currentStatus.avgWaitTime} hours.`,
      relatedPort: port._id,
      data: {
        congestionLevel,
        avgWaitTime: port.currentStatus.avgWaitTime,
        vesselsAtPort: port.currentStatus.vesselsAtPort
      }
    });
  }

  /**
   * Create quality deviation alert
   */
  async createQualityAlert(vessel, parameter, value, threshold) {
    return this.createAlert({
      type: 'quality-deviation',
      severity: 'high',
      title: `Quality deviation in ${vessel.name}`,
      message: `${parameter} in vessel ${vessel.name} is ${value}, exceeding threshold of ${threshold}.`,
      relatedVessel: vessel._id,
      data: {
        parameter,
        value,
        threshold
      }
    });
  }

  /**
   * Get active alerts
   */
  async getActiveAlerts(filters = {}) {
    try {
      const query = { status: 'active', ...filters };
      const alerts = await Alert.find(query)
        .sort({ createdAt: -1 })
        .populate('relatedVessel', 'name vesselId')
        .populate('relatedPort', 'name code')
        .populate('relatedPlant', 'name code');
      
      return alerts;
    } catch (error) {
      logger.error('Error fetching active alerts:', error);
      throw error;
    }
  }

  /**
   * Resolve alert
   */
  async resolveAlert(alertId, userId) {
    try {
      const alert = await Alert.findByIdAndUpdate(
        alertId,
        {
          status: 'resolved',
          resolvedAt: new Date(),
          resolvedBy: userId
        },
        { new: true }
      );
      
      if (alert) {
        logger.info(`Alert resolved: ${alertId} by user ${userId}`);
      }
      
      return alert;
    } catch (error) {
      logger.error('Error resolving alert:', error);
      throw error;
    }
  }

  /**
   * Auto-resolve alerts based on conditions
   */
  async autoResolveAlerts() {
    try {
      // Resolve stock alerts if stock is back to normal
      const stockAlerts = await Alert.find({
        type: 'stock-level',
        status: 'active'
      }).populate('relatedPlant');

      for (const alert of stockAlerts) {
        if (alert.relatedPlant) {
          const material = alert.data.material;
          const daysOfStock = alert.relatedPlant.calculateDaysOfStock(material);
          
          if (daysOfStock >= 15) {
            await this.resolveAlert(alert._id, null);
          }
        }
      }

      // Resolve port congestion alerts if congestion is below threshold
      const congestionAlerts = await Alert.find({
        type: 'port-congestion',
        status: 'active'
      }).populate('relatedPort');

      for (const alert of congestionAlerts) {
        if (alert.relatedPort && alert.relatedPort.currentStatus.congestion < 50) {
          await this.resolveAlert(alert._id, null);
        }
      }

      logger.info('Auto-resolve alerts completed');
    } catch (error) {
      logger.error('Error auto-resolving alerts:', error);
    }
  }
}

module.exports = new AlertService();
