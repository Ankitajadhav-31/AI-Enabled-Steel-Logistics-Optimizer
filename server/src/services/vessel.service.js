const Vessel = require('../models/Vessel');
const alertService = require('./alert.service');
const logger = require('../config/logger');

class VesselService {
  /**
   * Get all vessels with filters
   */
  async getAllVessels(filters = {}) {
    try {
      const query = {};
      
      if (filters.status) {
        query.status = filters.status;
      }
      
      if (filters.cargoType) {
        query.cargoType = filters.cargoType;
      }
      
      if (filters.search) {
        query.$or = [
          { name: { $regex: filters.search, $options: 'i' } },
          { vesselId: { $regex: filters.search, $options: 'i' } }
        ];
      }

      const vessels = await Vessel.find(query)
        .populate('portAssignments.port', 'name code')
        .populate('plantAllocations.plant', 'name code')
        .sort({ createdAt: -1 });

      return vessels;
    } catch (error) {
      logger.error('Error fetching vessels:', error);
      throw error;
    }
  }

  /**
   * Update vessel ETA and check for delays
   */
  async updateVesselETA(vesselId, newETA) {
    try {
      const vessel = await Vessel.findById(vesselId);
      
      if (!vessel) {
        throw new Error('Vessel not found');
      }

      const oldETA = vessel.eta;
      vessel.eta = newETA;
      await vessel.save();

      // Check if delayed by more than 24 hours
      if (oldETA && newETA > oldETA) {
        const delayHours = (newETA - oldETA) / (1000 * 60 * 60);
        
        if (delayHours > 24) {
          await alertService.createVesselDelayAlert(vessel, oldETA, newETA);
        }
      }

      logger.info(`Vessel ETA updated: ${vessel.name} - ${newETA}`);
      return vessel;
    } catch (error) {
      logger.error('Error updating vessel ETA:', error);
      throw error;
    }
  }

  /**
   * Update vessel location
   */
  async updateVesselLocation(vesselId, latitude, longitude) {
    try {
      const vessel = await Vessel.findByIdAndUpdate(
        vesselId,
        {
          currentLocation: {
            latitude,
            longitude,
            lastUpdated: new Date()
          }
        },
        { new: true }
      );

      return vessel;
    } catch (error) {
      logger.error('Error updating vessel location:', error);
      throw error;
    }
  }

  /**
   * Update vessel status
   */
  async updateVesselStatus(vesselId, status) {
    try {
      const vessel = await Vessel.findById(vesselId);
      
      if (!vessel) {
        throw new Error('Vessel not found');
      }

      const oldStatus = vessel.status;
      vessel.status = status;

      // Set ATA if vessel arrived
      if (status === 'arrived' && !vessel.ata) {
        vessel.ata = new Date();
      }

      // Set ATD if vessel departed
      if (status === 'departed' && !vessel.atd) {
        vessel.atd = new Date();
      }

      await vessel.save();

      logger.info(`Vessel status updated: ${vessel.name} - ${oldStatus} → ${status}`);
      return vessel;
    } catch (error) {
      logger.error('Error updating vessel status:', error);
      throw error;
    }
  }

  /**
   * Get vessels arriving soon
   */
  async getVesselsArrivingSoon(days = 7) {
    try {
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + days);

      const vessels = await Vessel.find({
        status: 'sailing',
        eta: {
          $gte: new Date(),
          $lte: endDate
        }
      })
        .populate('portAssignments.port', 'name code')
        .sort({ eta: 1 });

      return vessels;
    } catch (error) {
      logger.error('Error fetching vessels arriving soon:', error);
      throw error;
    }
  }

  /**
   * Check vessel quality parameters
   */
  async checkVesselQuality(vesselId) {
    try {
      const vessel = await Vessel.findById(vesselId);
      
      if (!vessel || !vessel.quality) {
        return { passed: true, issues: [] };
      }

      const issues = [];

      // Check GCV (Gross Calorific Value)
      if (vessel.quality.gcv && vessel.quality.gcv < 6000) {
        issues.push({
          parameter: 'GCV',
          value: vessel.quality.gcv,
          threshold: 6000,
          message: 'GCV below minimum threshold'
        });
      }

      // Check Ash content
      if (vessel.quality.ash && vessel.quality.ash > 20) {
        issues.push({
          parameter: 'Ash',
          value: vessel.quality.ash,
          threshold: 20,
          message: 'Ash content exceeds maximum threshold'
        });
      }

      // Check Sulfur content
      if (vessel.quality.sulfur && vessel.quality.sulfur > 1.0) {
        issues.push({
          parameter: 'Sulfur',
          value: vessel.quality.sulfur,
          threshold: 1.0,
          message: 'Sulfur content exceeds maximum threshold'
        });
      }

      // Create alerts for quality issues
      for (const issue of issues) {
        await alertService.createQualityAlert(
          vessel,
          issue.parameter,
          issue.value,
          issue.threshold
        );
      }

      return {
        passed: issues.length === 0,
        issues
      };
    } catch (error) {
      logger.error('Error checking vessel quality:', error);
      throw error;
    }
  }
}

module.exports = new VesselService();
