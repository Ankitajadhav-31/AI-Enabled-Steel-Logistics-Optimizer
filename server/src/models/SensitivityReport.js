/**
 * SensitivityReport Model
 * Stores generated reports for scenario sets
 */

const mongoose = require('mongoose');

const SensitivityReportSchema = new mongoose.Schema({
    reportId: { type: String, required: true, unique: true },
    setId: { type: String, required: true, index: true },
    generatedAt: { type: Date, default: Date.now },
    generatedBy: String,
    reportType: { type: String, enum: ['CSV', 'PDF', 'BOTH'], default: 'CSV' },
    csvPath: String,
    pdfPath: String,
    topDrivers: [{
        paramName: String,
        avgImpact: Number,
        direction: String
    }],
    summary: {
        totalScenarios: Number,
        completedScenarios: Number,
        bestCostDelta: Number,
        worstCostDelta: Number,
        avgCostDelta: Number
    },
    metadata: mongoose.Schema.Types.Mixed
});

module.exports = mongoose.model('SensitivityReport', SensitivityReportSchema);
