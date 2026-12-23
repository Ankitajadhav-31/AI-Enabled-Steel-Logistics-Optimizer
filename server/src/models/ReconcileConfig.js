/**
 * ReconcileConfig Model
 * Configuration for reconciliation thresholds and rules
 */

const mongoose = require('mongoose');

const reconcileConfigSchema = new mongoose.Schema({
    configId: {
        type: String,
        required: true,
        unique: true,
        default: 'DEFAULT'
    },
    thresholds: {
        etaDriftHours: { type: Number, default: 8 },
        dischargeRateVariancePct: { type: Number, default: 20 },
        tonDeltaPct: { type: Number, default: 5 },
        costDeltaAlertPct: { type: Number, default: 50 },
        matchWindowHours: { type: Number, default: 48 }
    },
    demurrageRates: {
        defaultRatePerDayInr: { type: Number, default: 500000 },
        freeDays: { type: Number, default: 3 },
        portRates: mongoose.Schema.Types.Mixed
    },
    retention: {
        executionRecordsDays: { type: Number, default: 730 },
        reportsDays: { type: Number, default: 2555 }
    },
    autoReconcile: { type: Boolean, default: false },
    notifyFinanceThresholdInr: { type: Number, default: 1000000 },
    active: { type: Boolean, default: true }
}, {
    timestamps: true
});

module.exports = mongoose.model('ReconcileConfig', reconcileConfigSchema);
