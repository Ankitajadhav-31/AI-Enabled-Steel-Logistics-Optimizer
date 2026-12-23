const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/error.middleware');
const logger = require('./config/logger');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));

// Rate limiting - Increased for development
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs (increased for dev)
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api', limiter);

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Compression
app.use(compression());

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/user-management', require('./routes/userManagementRoutes'));
app.use('/api/vessels', require('./routes/vesselRoutes'));
app.use('/api/ports', require('./routes/portRoutes'));
app.use('/api/plants', require('./routes/plantRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/optimization', require('./routes/optimizationRoutes'));
app.use('/api/predictions', require('./routes/predictionRoutes')); // ML Predictions
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/stocks', require('./routes/stockRoutes'));
app.use('/api/port-stock', require('./routes/portStock'));
app.use('/api/scenarios', require('./routes/scenarioRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));

// New operational routes
app.use('/api/rakes', require('./routes/rakeRoutes'));
app.use('/api/rake-requests', require('./routes/rakeRequestRoutes'));
app.use('/api/rail-schedules', require('./routes/railSchedules'));
app.use('/api/rail-freight-rates', require('./routes/railFreightRates'));
app.use('/api/demands', require('./routes/demands'));
app.use('/api/incidents', require('./routes/incidents'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/operations', require('./routes/operationsRoutes'));

// Ocean freight routes
app.use('/api/costs', require('./routes/costs'));
app.use('/api/routes', require('./routes/costs')); // Route distance endpoint
app.use('/api/admin/import', require('./routes/adminImport'));

// Demurrage & Detention routes
app.use('/api/demurrage', require('./routes/demurrage'));

// Storage & Stock Aging routes
app.use('/api/storage', require('./routes/storage'));

// Business Rules & Override routes
app.use('/api/rules', require('./routes/rules'));
app.use('/api/overrides', require('./routes/overrides'));

// Sequential Discharge Rules (Haldia) routes
app.use('/api/sequence-rules', require('./routes/sequenceRules'));
app.use('/api/plans', require('./routes/plans'));

// Dispatch Plans routes
app.use('/api/dispatch-plans', require('./routes/dispatchPlans'));

// Rake Management routes
app.use('/api/rakes', require('./routes/rakes'));

// Quality Management routes
app.use('/api/quality', require('./routes/quality'));

// Import/ETL routes
app.use('/api/imports', require('./routes/imports'));

// SAP Integration routes
app.use('/api/sap', require('./routes/sap.routes'));

// AI Prediction routes
app.use('/api/ai', require('./routes/ai'));

// ML Predictions routes (direct connection to ML API)
app.use('/api/ml', require('./routes/mlPredictions'));

// Sensitivity Analysis routes
app.use('/api/sensitivity', require('./routes/sensitivity'));

// Contingency Handling routes
app.use('/api/contingency', require('./routes/contingency'));

// Approval Workflow routes
app.use('/api/approval', require('./routes/approval'));

// Cost Run Tracking routes
app.use('/api/cost-runs', require('./routes/costRuns'));

// Planned vs Actual Reconciliation routes
app.use('/api/planned-actual', require('./routes/plannedActual'));

// Audit Log routes
app.use('/api/audit-logs', require('./routes/auditLogs'));

// Plan Lifecycle routes
app.use('/api', require('./routes/planLifecycle'));

// Optimizer routes
app.use('/api/optimizer', require('./routes/optimizer'));

// Alert System routes
app.use('/api/alerts', require('./routes/alerts'));

// Email Test routes (for development/testing)
app.use('/api/test-email', require('./routes/testEmail'));

// Reconciliation routes
app.use('/api/reconcile', require('./routes/reconcile'));

// Multi-Period Planning routes
app.use('/api/monthly-plans', require('./routes/monthlyPlans'));
app.use('/api/scheduler', require('./routes/scheduler'));

// Business Rules routes
app.use('/api/rules', require('./routes/businessRules'));

// Metrics endpoint for Prometheus
let metricsClient;
try {
  metricsClient = require('./services/metrics').client;
} catch (e) {
  logger.warn('Metrics service not available:', e.message);
}

app.get('/metrics', async (req, res) => {
  if (!metricsClient) {
    return res.status(503).json({ error: 'Metrics not available' });
  }
  try {
    res.set('Content-Type', metricsClient.register.contentType);
    res.end(await metricsClient.register.metrics());
  } catch (ex) {
    res.status(500).end(ex.toString());
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Error handler (must be last)
app.use(errorHandler);

module.exports = app;
