/**
 * Prometheus Metrics Utilities
 * Gracefully handles missing prom-client dependency
 */

let client;
let register;
let metricsEnabled = false;

try {
    client = require('prom-client');
    metricsEnabled = true;

    // Create a Registry
    register = new client.Registry();

    // Add default metrics
    client.collectDefaultMetrics({ register });

    // Custom metrics
    const planVersionsCreated = new client.Counter({
        name: 'plan_versions_created_total',
        help: 'Total number of plan versions created',
        labelNames: ['status'],
        registers: [register]
    });

    const planTransitions = new client.Counter({
        name: 'plan_transitions_total',
        help: 'Total number of plan state transitions',
        labelNames: ['from', 'to', 'forced'],
        registers: [register]
    });

    const planSimulationDuration = new client.Histogram({
        name: 'plan_simulation_duration_seconds',
        help: 'Duration of plan simulations',
        buckets: [0.5, 1, 2, 5, 10, 30],
        registers: [register]
    });

    const planActivationLatency = new client.Histogram({
        name: 'plan_activation_latency_seconds',
        help: 'Time from APPROVED to ACTIVE state',
        buckets: [1, 5, 10, 30, 60, 300],
        registers: [register]
    });

    const planEditLockAcquired = new client.Counter({
        name: 'plan_edit_lock_acquired_total',
        help: 'Total number of edit locks acquired',
        labelNames: ['planId'],
        registers: [register]
    });

    // Helper functions
    const incrementCounter = (metricName, labels = {}) => {
        if (!metricsEnabled) return;

        switch (metricName) {
            case 'plan_versions_created_total':
                planVersionsCreated.inc(labels);
                break;
            case 'plan_transitions_total':
                planTransitions.inc(labels);
                break;
            case 'plan_edit_lock_acquired_total':
                planEditLockAcquired.inc(labels);
                break;
            default:
                console.warn(`Unknown metric: ${metricName}`);
        }
    };

    const recordHistogram = (metricName, value, labels = {}) => {
        if (!metricsEnabled) return;

        switch (metricName) {
            case 'plan_simulation_duration_seconds':
                planSimulationDuration.observe(labels, value);
                break;
            case 'plan_activation_latency_seconds':
                planActivationLatency.observe(labels, value);
                break;
            default:
                console.warn(`Unknown histogram: ${metricName}`);
        }
    };

    const getMetrics = async () => {
        if (!metricsEnabled) return 'Metrics not available';
        return await register.metrics();
    };

    module.exports = {
        register,
        incrementCounter,
        recordHistogram,
        getMetrics,
        metricsEnabled
    };

} catch (error) {
    console.warn('⚠️ prom-client not installed. Metrics disabled. Install with: npm install prom-client');

    // Provide no-op functions when prom-client is not available
    module.exports = {
        register: null,
        incrementCounter: () => { },
        recordHistogram: () => { },
        getMetrics: async () => 'Metrics not available - prom-client not installed',
        metricsEnabled: false
    };
}
