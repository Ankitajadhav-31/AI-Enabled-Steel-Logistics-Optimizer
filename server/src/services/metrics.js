/**
 * Prometheus Metrics Service
 * 
 * Provides application metrics for monitoring
 */

const client = require('prom-client');

// Collect default metrics (CPU, memory, etc.)
client.collectDefaultMetrics({ timeout: 5000 });

// Sensitivity Analysis Metrics
const scenarioLatency = new client.Histogram({
    name: 'sensitivity_runScenario_duration_seconds',
    help: 'Duration of runScenario in seconds',
    buckets: [0.1, 0.5, 1, 2, 5, 10, 30, 60],
    labelNames: ['mode', 'status']
});

const setRunLatency = new client.Histogram({
    name: 'sensitivity_runScenarioSet_duration_seconds',
    help: 'Duration of runScenarioSet in seconds',
    buckets: [1, 5, 10, 30, 60, 180, 600],
    labelNames: ['phase', 'scenario_count']
});

const scenarioCounter = new client.Counter({
    name: 'sensitivity_runScenario_total',
    help: 'Total number of runScenario executions',
    labelNames: ['status', 'cached']
});

const cacheHitRate = new client.Gauge({
    name: 'sensitivity_cache_hit_rate',
    help: 'Cache hit rate for scenario results'
});

const optimizerCalls = new client.Counter({
    name: 'optimizer_calls_total',
    help: 'Total optimizer calls',
    labelNames: ['type', 'status']
});

// AI Prediction Metrics
const aiPredictionLatency = new client.Histogram({
    name: 'ai_prediction_duration_seconds',
    help: 'Duration of AI predictions in seconds',
    buckets: [0.1, 0.5, 1, 2, 5, 10],
    labelNames: ['model_type', 'cached']
});

const aiPredictionCounter = new client.Counter({
    name: 'ai_predictions_total',
    help: 'Total AI predictions made',
    labelNames: ['model_type', 'status']
});


// HTTP Request Metrics
const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    buckets: [0.1, 0.5, 1, 2, 5, 10],
    labelNames: ['method', 'route', 'status_code']
});

const httpRequestsTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code']
});

// Database Metrics
const dbQueryDuration = new client.Histogram({
    name: 'db_query_duration_seconds',
    help: 'Duration of database queries in seconds',
    buckets: [0.001, 0.01, 0.1, 0.5, 1, 2, 5],
    labelNames: ['operation', 'collection']
});

const dbConnectionsActive = new client.Gauge({
    name: 'db_connections_active',
    help: 'Number of active database connections'
});

// Helper functions to record metrics
function recordScenarioLatency(durationSeconds, mode, status) {
    scenarioLatency.labels(mode, status).observe(durationSeconds);
}

function recordScenarioCount(status, cached = false) {
    scenarioCounter.labels(status, cached.toString()).inc();
}

function recordSetRunLatency(durationSeconds, phase, scenarioCount) {
    setRunLatency.labels(phase, scenarioCount.toString()).observe(durationSeconds);
}

function recordCacheHitRate(rate) {
    cacheHitRate.set(rate);
}

function recordOptimizerCall(type, status) {
    optimizerCalls.labels(type, status).inc();
}

function recordAIPrediction(modelType, durationSeconds, cached = false, status = 'success') {
    aiPredictionLatency.labels(modelType, cached.toString()).observe(durationSeconds);
    aiPredictionCounter.labels(modelType, status).inc();
}

function recordHttpRequest(method, route, statusCode, durationSeconds) {
    httpRequestDuration.labels(method, route, statusCode.toString()).observe(durationSeconds);
    httpRequestsTotal.labels(method, route, statusCode.toString()).inc();
}

function recordDbQuery(operation, collection, durationSeconds) {
    dbQueryDuration.labels(operation, collection).observe(durationSeconds);
}

function setDbConnectionsActive(count) {
    dbConnectionsActive.set(count);
}

// Express middleware to automatically record HTTP metrics
function httpMetricsMiddleware() {
    return (req, res, next) => {
        const start = Date.now();

        res.on('finish', () => {
            const duration = (Date.now() - start) / 1000;
            const route = req.route?.path || req.path || 'unknown';
            recordHttpRequest(req.method, route, res.statusCode, duration);
        });

        next();
    };
}

// Approval Workflow Metrics
const approvalRequestsCreated = new client.Counter({
    name: 'approval_requests_created_total',
    help: 'Total approval requests created',
    labelNames: ['type']
});

const approvalRequestsApproved = new client.Counter({
    name: 'approval_requests_approved_total',
    help: 'Total approval requests approved'
});

const approvalRequestLatency = new client.Histogram({
    name: 'approval_request_latency_seconds',
    help: 'Time from submission to resolution',
    buckets: [60, 300, 900, 1800, 3600, 7200, 14400, 28800, 86400]
});

function recordApprovalCreated(type) {
    approvalRequestsCreated.labels(type).inc();
}

function recordApprovalApproved() {
    approvalRequestsApproved.inc();
}

function recordApprovalLatency(durationSeconds) {
    approvalRequestLatency.observe(durationSeconds);
}

module.exports = {
    client,
    // Metrics objects
    scenarioLatency,
    setRunLatency,
    scenarioCounter,
    cacheHitRate,
    optimizerCalls,
    aiPredictionLatency,
    aiPredictionCounter,
    httpRequestDuration,
    httpRequestsTotal,
    dbQueryDuration,
    dbConnectionsActive,
    // Helper functions
    recordScenarioLatency,
    recordScenarioCount,
    recordSetRunLatency,
    recordCacheHitRate,
    recordOptimizerCall,
    recordAIPrediction,
    recordHttpRequest,
    recordDbQuery,
    setDbConnectionsActive,
    httpMetricsMiddleware,
    // Approval metrics
    approvalRequestsCreated,
    approvalRequestsApproved,
    approvalRequestLatency,
    recordApprovalCreated,
    recordApprovalApproved,
    recordApprovalLatency
};
