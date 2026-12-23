/**
 * Export Service
 * CSV and PDF export for reconciliation reports
 */

const ReconciliationReport = require('../models/ReconciliationReport');
const PlannedActualMatch = require('../models/PlannedActualMatch');

class ExportService {
    /**
     * Export report to CSV
     */
    async exportReportToCSV(reportId) {
        const report = await ReconciliationReport.findOne({ reportId });
        if (!report) throw new Error('Report not found');

        const matchIds = report.entries.map(e => e.matchId);
        const matches = await PlannedActualMatch.find({ matchId: { $in: matchIds } });

        // Build CSV content
        const headers = [
            'Match ID', 'Vessel ID', 'Voyage No', 'Status',
            'Planned ETA', 'Actual Arrival', 'ETA Drift (hrs)',
            'Planned Tons', 'Actual Tons', 'Ton Delta',
            'Planned Demurrage (INR)', 'Actual Demurrage (INR)', 'Cost Delta (INR)',
            'Root Causes'
        ];

        const rows = matches.map(m => [
            m.matchId,
            m.vesselId,
            m.voyageNo || '',
            m.status,
            m.planned?.eta ? new Date(m.planned.eta).toISOString() : '',
            m.actual?.arrivalAt ? new Date(m.actual.arrivalAt).toISOString() : '',
            m.deltas?.etaDriftHours?.toFixed(2) || '',
            m.planned?.plannedTons || '',
            m.actual?.actualTons || '',
            m.deltas?.tonDelta || '',
            m.planned?.plannedDemurrageInr || '',
            m.actual?.demurrageInr || '',
            m.deltas?.costDeltaInr || '',
            (m.rootCauses || []).join('; ')
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
        ].join('\n');

        // Add summary section
        const summary = `
\n\nSUMMARY
Report ID,${report.reportId}
Plan ID,${report.planId}
Version ID,${report.versionId}
Generated At,${new Date(report.createdAt).toISOString()}
Total Matches,${report.kpis?.totalMatches || 0}
Total Planned Tons,${report.kpis?.totalPlannedTons || 0}
Total Actual Tons,${report.kpis?.totalActualTons || 0}
Total Planned Demurrage (INR),${report.kpis?.totalPlannedDemurrageInr || 0}
Total Actual Demurrage (INR),${report.kpis?.totalActualDemurrageInr || 0}
Cost Delta %,${report.kpis?.costDeltaPercent?.toFixed(2) || 0}
On-Time Delivery %,${report.kpis?.onTimeDeliveryPct?.toFixed(2) || 0}
`;

        return csvContent + summary;
    }

    /**
     * Export report to HTML (for PDF conversion)
     */
    async exportReportToHTML(reportId) {
        const report = await ReconciliationReport.findOne({ reportId });
        if (!report) throw new Error('Report not found');

        const matchIds = report.entries.map(e => e.matchId);
        const matches = await PlannedActualMatch.find({ matchId: { $in: matchIds } });

        const formatCurrency = (val) => val ? `₹${val.toLocaleString('en-IN')}` : '₹0';
        const formatDate = (date) => date ? new Date(date).toLocaleDateString('en-IN') : '-';

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Reconciliation Report - ${report.reportId}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; color: #333; }
        h1 { color: #1a56db; border-bottom: 2px solid #1a56db; padding-bottom: 10px; }
        h2 { color: #374151; margin-top: 30px; }
        .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .meta { background: #f3f4f6; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
        .meta p { margin: 5px 0; }
        .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }
        .kpi-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; text-align: center; }
        .kpi-value { font-size: 24px; font-weight: bold; color: #1a56db; }
        .kpi-label { font-size: 12px; color: #6b7280; margin-top: 5px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; font-size: 12px; }
        th { background: #f9fafb; font-weight: 600; }
        tr:nth-child(even) { background: #f9fafb; }
        .positive { color: #059669; }
        .negative { color: #dc2626; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; }
        .badge-pending { background: #fef3c7; color: #92400e; }
        .badge-reconciled { background: #d1fae5; color: #065f46; }
        .badge-disputed { background: #fee2e2; color: #991b1b; }
        .footer { margin-top: 40px; text-align: center; color: #6b7280; font-size: 12px; }
    </style>
</head>
<body>
    <h1>Reconciliation Report</h1>
    
    <div class="meta">
        <p><strong>Report ID:</strong> ${report.reportId}</p>
        <p><strong>Plan:</strong> ${report.planId} (${report.versionId})</p>
        <p><strong>Generated:</strong> ${formatDate(report.createdAt)}</p>
    </div>

    <h2>Key Performance Indicators</h2>
    <div class="kpi-grid">
        <div class="kpi-card">
            <div class="kpi-value">${report.kpis?.totalMatches || 0}</div>
            <div class="kpi-label">Total Matches</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-value">${report.kpis?.onTimeDeliveryPct?.toFixed(1) || 0}%</div>
            <div class="kpi-label">On-Time Delivery</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-value ${report.kpis?.costDeltaPercent > 0 ? 'negative' : 'positive'}">${report.kpis?.costDeltaPercent?.toFixed(1) || 0}%</div>
            <div class="kpi-label">Cost Variance</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-value">${formatCurrency(report.kpis?.totalActualDemurrageInr)}</div>
            <div class="kpi-label">Total Demurrage</div>
        </div>
    </div>

    <h2>Vessel Matches</h2>
    <table>
        <thead>
            <tr>
                <th>Vessel</th>
                <th>Status</th>
                <th>ETA Drift</th>
                <th>Planned Tons</th>
                <th>Actual Tons</th>
                <th>Planned Demurrage</th>
                <th>Actual Demurrage</th>
                <th>Cost Delta</th>
                <th>Root Causes</th>
            </tr>
        </thead>
        <tbody>
            ${matches.map(m => `
            <tr>
                <td><strong>${m.vesselId}</strong><br><small>${m.voyageNo || ''}</small></td>
                <td><span class="badge badge-${m.status.toLowerCase()}">${m.status}</span></td>
                <td>${m.deltas?.etaDriftHours?.toFixed(1) || 0}h</td>
                <td>${m.planned?.plannedTons?.toLocaleString() || 0}</td>
                <td>${m.actual?.actualTons?.toLocaleString() || 0}</td>
                <td>${formatCurrency(m.planned?.plannedDemurrageInr)}</td>
                <td>${formatCurrency(m.actual?.demurrageInr)}</td>
                <td class="${m.deltas?.costDeltaInr > 0 ? 'negative' : 'positive'}">${formatCurrency(m.deltas?.costDeltaInr)}</td>
                <td>${(m.rootCauses || []).join(', ')}</td>
            </tr>
            `).join('')}
        </tbody>
    </table>

    ${report.topDrivers?.length > 0 ? `
    <h2>Top Cost Drivers</h2>
    <table>
        <thead>
            <tr>
                <th>Driver</th>
                <th>Impact (INR)</th>
                <th>Count</th>
            </tr>
        </thead>
        <tbody>
            ${report.topDrivers.map(d => `
            <tr>
                <td>${d.driver}</td>
                <td>${formatCurrency(d.impactInr)}</td>
                <td>${d.count || 0}</td>
            </tr>
            `).join('')}
        </tbody>
    </table>
    ` : ''}

    <div class="footer">
        <p>Generated by Haldia Logistics System</p>
        <p>${new Date().toISOString()}</p>
    </div>
</body>
</html>
        `;

        return html;
    }

    /**
     * Export matches to CSV
     */
    async exportMatchesToCSV(params = {}) {
        const { planId, versionId, status } = params;

        const query = {};
        if (planId) query.planId = planId;
        if (versionId) query.versionId = versionId;
        if (status) query.status = status;

        const matches = await PlannedActualMatch.find(query).sort({ createdAt: -1 });

        const headers = [
            'Match ID', 'Plan ID', 'Version ID', 'Vessel ID', 'Voyage No', 'Status',
            'Planned ETA', 'Actual Arrival', 'ETA Drift (hrs)',
            'Planned Start', 'Actual Start', 'Planned End', 'Actual End',
            'Planned Tons', 'Actual Tons', 'Ton Delta',
            'Planned Rakes', 'Actual Rakes',
            'Planned Demurrage', 'Actual Demurrage', 'Cost Delta',
            'Root Causes', 'Reconciled By', 'Reconciled At'
        ];

        const rows = matches.map(m => [
            m.matchId,
            m.planId,
            m.versionId,
            m.vesselId,
            m.voyageNo || '',
            m.status,
            m.planned?.eta ? new Date(m.planned.eta).toISOString() : '',
            m.actual?.arrivalAt ? new Date(m.actual.arrivalAt).toISOString() : '',
            m.deltas?.etaDriftHours?.toFixed(2) || '',
            m.planned?.plannedStart ? new Date(m.planned.plannedStart).toISOString() : '',
            m.actual?.startDischargeAt ? new Date(m.actual.startDischargeAt).toISOString() : '',
            m.planned?.plannedEnd ? new Date(m.planned.plannedEnd).toISOString() : '',
            m.actual?.endDischargeAt ? new Date(m.actual.endDischargeAt).toISOString() : '',
            m.planned?.plannedTons || '',
            m.actual?.actualTons || '',
            m.deltas?.tonDelta || '',
            m.planned?.plannedRakes || '',
            m.actual?.actualRakes || '',
            m.planned?.plannedDemurrageInr || '',
            m.actual?.demurrageInr || '',
            m.deltas?.costDeltaInr || '',
            (m.rootCauses || []).join('; '),
            m.reconciledBy || '',
            m.reconciledAt ? new Date(m.reconciledAt).toISOString() : ''
        ]);

        return [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
        ].join('\n');
    }

    /**
     * Record export in report
     */
    async recordExport(reportId, format, exportedBy, fileUrl = null) {
        await ReconciliationReport.updateOne(
            { reportId },
            {
                $push: {
                    exportedFormats: {
                        format,
                        exportedAt: new Date(),
                        exportedBy,
                        fileUrl
                    }
                }
            }
        );
    }
}

module.exports = new ExportService();
