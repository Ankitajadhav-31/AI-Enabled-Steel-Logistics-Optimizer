const mongoose = require('mongoose');
const logger = require('./logger');

const connectDB = async () => {
  try {
    // Remove deprecated options - they're no longer needed in MongoDB Driver 4.0+
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      // Modern connection options
      serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
      socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
    });

    // Log connection success without exposing sensitive cluster information
    const dbType = process.env.MONGODB_URI.includes('mongodb+srv') ? 'MongoDB Atlas' : 'Local MongoDB';
    logger.info(`✓ Database connected successfully (${dbType})`);
    logger.info(`✓ Database name: ${conn.connection.name}`);
    
    // Only show detailed connection info in development mode
    if (process.env.NODE_ENV === 'development') {
      logger.info(`✓ Connection ready state: ${conn.connection.readyState}`);
    }
  } catch (error) {
    logger.error(`✗ MongoDB Connection Error: ${error.message}`);
    
    // Provide helpful error messages without exposing sensitive data
    if (error.message.includes('bad auth')) {
      logger.error('Authentication failed. Please check your MongoDB credentials in .env file');
    } else if (error.message.includes('ENOTFOUND')) {
      logger.error('MongoDB server not found. Please check your MONGODB_URI in .env file');
    } else if (error.message.includes('timeout')) {
      logger.error('Connection timeout. Check your network or firewall settings');
    }
    
    process.exit(1);
  }
};

// Handle connection events
mongoose.connection.on('connected', () => {
  logger.info('✓ Mongoose connected to database');
});

mongoose.connection.on('error', (err) => {
  // Log error without exposing sensitive connection details
  logger.error(`✗ Mongoose connection error: ${err.name}`);
});

mongoose.connection.on('disconnected', () => {
  logger.warn('⚠ Mongoose disconnected from database');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  logger.info('✓ Database connection closed gracefully');
  process.exit(0);
});

module.exports = connectDB;
