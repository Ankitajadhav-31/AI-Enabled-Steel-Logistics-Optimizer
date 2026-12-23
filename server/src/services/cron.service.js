const cron = require('node-cron');
const alertService = require('./alert.service');
const Plant = require('../models/Plant');
const Port = require('../models/Port');
const Vessel = require('../models/Vessel');
const logger = require('../config/logger');

class CronService {
  constructor() {
    this.jobs = [];
  }

  /**
   * Initialize all cron jobs
   */
  init() {
    logger.info('Initializing cron jobs...');

    // Check stock levels every hour
    this.jobs.push(
      cron.schedule('0 * * * *', async () => {
        await this.checkStockLevels();
      })
    );

    // Check port congestion every 30 minutes
    this.jobs.push(
      cron.schedule('*/30 * * * *', async () => {
        await this.checkPortCongestion();
      })
    );

    // Check vessel delays every 2 hours
    this.jobs.push(
      cron.schedule('0 */2 * * *', async () => {
        await this.checkVesselDelays();
      })
    );

    // Auto-resolve alerts every 6 hours
    this.jobs.push(
      cron.schedule('0 */6 * * *', async () => {
        await alertService.autoResolveAlerts();
      })
    );

    // Daily cleanup at midnight
    this.jobs.push(
      cron.schedule('0 0 * * *', async () => {
        await this.dailyCleanup();
      })
    );

    logger.info(`${this.jobs.length} cron jobs initialized`);
  }

  /**
   * Check stock levels and create alerts
   */
  async checkStockLevels() {
    try {
      logger.info('Checking stock levels...');

      const plants = await Plant.find({ isActive: true });

      for (const plant of plants) {
        // Check coal stock
        if (plant.isStockCritical && plant.isStockCritical('coal')) {
          const minCoalStock = plant.thresholds?.minCoalStock || 0;
          await alertService.createStockAlert(
            plant,
            'coal',
            plant.currentStock?.coal?.quantity || 0,
            minCoalStock
          );
        }

        // Check limestone stock
        if (plant.isStockCritical && plant.isStockCritical('limestone')) {
          const minLimestoneStock = plant.thresholds?.minLimestoneStock || 0;
          await alertService.createStockAlert(
            plant,
            'limestone',
            plant.currentStock?.limestone?.quantity || 0,
            minLimestoneStock
          );
        }
      }

      logger.info('Stock level check completed');
    } catch (error) {
      logger.error('Error checking stock levels:', error);
    }
  }

  /**
   * Check port congestion and create alerts
   */
  async checkPortCongestion() {
    try {
      logger.info('Checking port congestion...');

      const ports = await Port.find({ isActive: true });

      for (const port of ports) {
        const congestion = port.currentStatus?.congestion || 0;
        if (congestion > 70) {
          await alertService.createPortCongestionAlert(
            port,
            congestion
          );
        }
      }

      logger.info('Port congestion check completed');
    } catch (error) {
      logger.error('Error checking port congestion:', error);
    }
  }

  /**
   * Check for vessel delays
   */
  async checkVesselDelays() {
    try {
      logger.info('Checking vessel delays...');

      const now = new Date();
      const vessels = await Vessel.find({
        status: 'sailing',
        eta: { $lt: now },
        ata: null
      });

      for (const vessel of vessels) {
        const delayHours = (now - vessel.eta) / (1000 * 60 * 60);

        if (delayHours > 24) {
          await alertService.createVesselDelayAlert(
            vessel,
            vessel.eta,
            now
          );
        }
      }

      logger.info('Vessel delay check completed');
    } catch (error) {
      logger.error('Error checking vessel delays:', error);
    }
  }

  /**
   * Daily cleanup tasks
   */
  async dailyCleanup() {
    try {
      logger.info('Running daily cleanup...');

      // Archive old resolved alerts (older than 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const Alert = require('../models/Alert');
      const result = await Alert.deleteMany({
        status: 'resolved',
        resolvedAt: { $lt: thirtyDaysAgo }
      });

      logger.info(`Daily cleanup completed: ${result.deletedCount} old alerts archived`);
    } catch (error) {
      logger.error('Error in daily cleanup:', error);
    }
  }

  /**
   * Stop all cron jobs
   */
  stopAll() {
    logger.info('Stopping all cron jobs...');
    this.jobs.forEach(job => job.stop());
    logger.info('All cron jobs stopped');
  }
}

module.exports = new CronService();
