require('dotenv').config();
const app = require('./app');
const http = require('http');
const socketIo = require('socket.io');
const connectDB = require('./config/database');
const logger = require('./config/logger');
const cronService = require('./services/cron.service');
const alertScheduler = require('./services/alertScheduler');
const notificationService = require('./services/notificationService');
const emailService = require('./services/emailService');
const schedulerCron = require('./jobs/schedulerCron');

const PORT = process.env.PORT || 5000;

// Connect to database
connectDB();

// Create HTTP server and Socket.io
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Initialize notification service with Socket.IO
notificationService.initialize(io);

// Start server
server.listen(PORT, async () => {
  logger.info(`✓ Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  logger.info(`✓ API available at http://localhost:${PORT}/api`);
  logger.info(`✓ Health check at http://localhost:${PORT}/health`);
  logger.info(`✓ WebSocket available at ws://localhost:${PORT}/alerts`);

  // Initialize email service
  await emailService.initialize();

  // Initialize cron jobs
  if (process.env.NODE_ENV !== 'test') {
    cronService.init();

    // Start alert scheduler - DISABLED due to network issues
    // alertScheduler.start({
    //   evaluationInterval: 5 * 60 * 1000,      // 5 minutes
    //   escalationInterval: 60 * 1000,          // 1 minute
    //   unsuppressInterval: 60 * 1000,          // 1 minute
    //   autoResolveInterval: 60 * 60 * 1000,    // 1 hour
    //   staleThreshold: 24 * 60 * 60 * 1000     // 24 hours
    // });
    // logger.info('✓ Alert scheduler started');
    logger.info('ℹ Alert scheduler disabled');

    // Start multi-period planning scheduler cron
    schedulerCron.init();
    logger.info('✓ Multi-period scheduler cron started');
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  cronService.stopAll();
  alertScheduler.stop();
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  cronService.stopAll();
  alertScheduler.stop();
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('unhandledRejection', (err) => {
  logger.error(`Unhandled Rejection: ${err.message}`);
  cronService.stopAll();
  alertScheduler.stop();
  server.close(() => process.exit(1));
});
