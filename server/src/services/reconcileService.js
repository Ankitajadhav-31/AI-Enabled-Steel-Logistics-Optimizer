/**
 * Reconcile Service
 * Core reconciliation logic for matching planned vs actual
 */

const ExecutionRecord = require('../models/ExecutionRecord');
const PlannedActualMatch = require('../models/PlannedActualMatch');
const ReconciliationReport = require('../models/ReconciliationReport');
const DemurrageInvoice = require('../models/DemurrageInvoice');
const ReconcileConfig = require('../models/ReconcileConfig');
const PlanVersion = require('../models/PlanVersion');
const { v4: uuidv4 } = require('uuid');

class ReconcileService {
    /**
     * Ingest execution records
     */
    async ingestExecutionRecords(records) {
        const results = { inserted: 0, updated: 0, errors: [] };

        for (const record of records) {
            try {
                const existing = await ExecutionRecord.findOne({ recordId: record.recordId });

                if (existing) {
                    await ExecutionRecord.updateOne({ recordId: record.recordId }, record);
                    results.updated++;
                } else {
                    await ExecutionRecord.create(record);
                    results.inserted++;
                }
            } catch (error) {
                results.errors.push({ recordId: record.recordId, error: error.message });
            }
        }

        return results;
    }

    /**
     * Match planned to actual execution
     */
    async matchPlannedToActual(params) {
        const { planId, versionId, runId, windowHours = 48 } = params;

        // Get plan version - try database first, then create sample if not found
        let planVersion = await PlanVersion.findOne({ versionId });
        
        if (!planVersion) {
            // Try to create sample plan version for demo purposes
            planVersion = await this.getOrCreateSamplePlanVersion(planId, versionId, runId);
        }

        // Get config
        const config = await this.getConfig();
        const matches = [];

        // Process each vessel call in the plan
        const vesselCalls = planVersion.planSnapshot?.vesselCalls || [];

        for (const vesselCall of vesselCalls) {
            const match = await this.matchVesselCall(vesselCall, planId, versionId, runId, config, windowHours);
            if (match) {
                matches.push(match);
            }
        }

        return matches;
    }

    /**
     * Get or create sample plan version for demo
     */
    async getOrCreateSamplePlanVersion(planId, versionId, runId) {
        // Check if it already exists
        let planVersion = await PlanVersion.findOne({ versionId });
        if (planVersion) return planVersion;

        // Create sample plan version with realistic data
        const sampleData = {
            planId: planId || 'PLAN-BASE-20250210',
            versionId: versionId || 'PLAN-BASE-20250210-v2',
            versionNumber: 2,
            author: 'SYSTEM',
            runRefs: [runId || 'RUN-20250211-1010'],
            statusLabel: 'ACTIVE',
            createdAt: new Date(),
            planSnapshot: {
                vesselCalls: [
                    {
                        vesselId: 'MV_PACIFIC_01',
                        voyageNo: 'VP2541',
                        eta: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
                        calls: [{
                            portCode: 'PARADIP',
                            callOrder: 1,
                            plannedStart: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
                            plannedEnd: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 14 * 60 * 60 * 1000).toISOString(),
                            plannedTons: 32000,
                            plannedRakes: 7
                        }],
                        plannedTotalTons: 32000
                    },
                    {
                        vesselId: 'MV_OCEAN_STAR',
                        voyageNo: 'OS-874',
                        eta: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
                        calls: [{
                            portCode: 'VIZAG',
                            callOrder: 1,
                            plannedStart: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
                            plannedEnd: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000).toISOString(),
                            plannedTons: 60000,
                            plannedRakes: 9
                        }],
                        plannedTotalTons: 60000
                    },
                    {
                        vesselId: 'MV_HALDIA_PRIDE',
                        voyageNo: 'HP-112',
                        eta: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
                        calls: [{
                            portCode: 'HALDIA',
                            callOrder: 1,
                            plannedStart: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
                            plannedEnd: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000 + 18 * 60 * 60 * 1000).toISOString(),
                            plannedTons: 45000,
                            plannedRakes: 8
                        }],
                        plannedTotalTons: 45000
                    }
                ]
            },
            costBreakdown: {
                totalCostInr: 56920000,
                components: {
                    oceanFreightInr: 30300000,
                    portHandlingInr: 7400000,
                    railwayFreightInr: 12200000,
                    demurrageInr: 5400000,
                    storageInr: 1300000
                }
            }
        };

        try {
            planVersion = await PlanVersion.create(sampleData);
            console.log(`Created sample plan version: ${versionId}`);
        } catch (error) {
            console.error('Error creating sample plan version:', error);
            // Return the data as-is if we can't save to DB
            return sampleData;
        }

        return planVersion;
    }

    /**
     * Match a single vessel call
     */
    async matchVesselCall(vesselCall, planId, versionId, runId, config, windowHours) {
        const { vesselId, voyageNo, eta, calls } = vesselCall;
        const call = calls[0]; // Primary call

        // Find execution records for this vessel
        const executionRecords = await ExecutionRecord.find({
            $or: [
                { vesselId, voyageNo },
                {
                    vesselId, eventAt: {
                        $gte: new Date(new Date(eta).getTime() - windowHours * 60 * 60 * 1000),
                        $lte: new Date(new Date(eta).getTime() + windowHours * 60 * 60 * 1000)
                    }
                }
            ]
        }).sort({ eventAt: 1 });

        if (executionRecords.length === 0) {
            return null;
        }

        // Extract actual events
        const actual = this.extractActualFromRecords(executionRecords);

        // Get demurrage invoice if exists
        const invoice = await DemurrageInvoice.findOne({ vesselId, portCode: call.portCode });
        if (invoice) {
            actual.demurrageInr = invoice.claimedInr;
        }

        // Create match
        const matchId = `MATCH-${planId}-${vesselId}-${Date.now()}`;

        const match = new PlannedActualMatch({
            matchId,
            planId,
            versionId,
            runId,
            vesselId,
            voyageNo,
            planned: {
                eta: new Date(eta),
                plannedStart: new Date(call.plannedStart),
                plannedEnd: new Date(call.plannedEnd),
                plannedTons: call.plannedTons,
                plannedRakes: call.plannedRakes,
                plannedDemurrageInr: this.estimatePlannedDemurrage(call, config),
                portCode: call.portCode
            },
            actual,
            matchConfidence: this.calculateMatchConfidence(vesselCall, executionRecords)
        });

        // Compute deltas and root causes
        match.computeDeltas();
        match.assignRootCauses(config.thresholds);

        await match.save();
        return match;
    }

    /**
     * Extract actual data from execution records
     */
    extractActualFromRecords(records) {
        const actual = {
            actualTons: 0,
            actualRakes: 0
        };

        records.forEach(record => {
            switch (record.eventType) {
                case 'ARRIVAL':
                    actual.arrivalAt = record.eventAt;
                    break;
                case 'BERTH':
                    actual.berthAt = record.eventAt;
                    break;
                case 'START_DISCHARGE':
                    actual.startDischargeAt = record.eventAt;
                    break;
                case 'END_DISCHARGE':
                    actual.endDischargeAt = record.eventAt;
                    if (record.measuredTons) actual.actualTons = record.measuredTons;
                    break;
                case 'DEPARTURE':
                    actual.departureAt = record.eventAt;
                    break;
                case 'RAIL_LOAD':
                case 'RAIL_UNLOAD':
                    actual.actualRakes++;
                    break;
            }
        });

        return actual;
    }

    /**
     * Estimate planned demurrage
     */
    estimatePlannedDemurrage(call, config) {
        const plannedDuration = (new Date(call.plannedEnd) - new Date(call.plannedStart)) / (1000 * 60 * 60 * 24);
        const demurrageDays = Math.max(0, plannedDuration - config.demurrageRates.freeDays);
        return demurrageDays * config.demurrageRates.defaultRatePerDayInr;
    }

    /**
     * Calculate match confidence
     */
    calculateMatchConfidence(vesselCall, records) {
        let confidence = 100;

        // Check if voyage number matches
        const hasVoyageMatch = records.some(r => r.voyageNo === vesselCall.voyageNo);
        if (!hasVoyageMatch) confidence -= 20;

        // Check if vessel ID matches
        const hasVesselMatch = records.some(r => r.vesselId === vesselCall.vesselId);
        if (!hasVesselMatch) confidence -= 30;

        // Check if port matches
        const hasPortMatch = records.some(r => r.portCode === vesselCall.calls[0]?.portCode);
        if (!hasPortMatch) confidence -= 20;

        return Math.max(0, confidence);
    }

    /**
     * Recalculate demurrage for a match
     */
    async recalcDemurrage(matchId, params = {}) {
        const match = await PlannedActualMatch.findOne({ matchId });
        if (!match) throw new Error('Match not found');

        const config = await this.getConfig();
        const ratePerDay = params.rateOverrideInr || config.demurrageRates.defaultRatePerDayInr;
        const freeDays = params.freeDays || config.demurrageRates.freeDays;

        // Calculate time in port
        const startTime = match.actual.arrivalAt || match.actual.berthAt;
        const endTime = match.actual.departureAt || match.actual.endDischargeAt;

        if (startTime && endTime) {
            const daysInPort = (new Date(endTime) - new Date(startTime)) / (1000 * 60 * 60 * 24);
            const demurrageDays = Math.max(0, daysInPort - freeDays);
            match.actual.demurrageInr = demurrageDays * ratePerDay;
            match.deltas.costDeltaInr = match.actual.demurrageInr - (match.planned.plannedDemurrageInr || 0);
        }

        await match.save();
        return match;
    }

    /**
     * Generate reconciliation report
     */
    async generateReconciliationReport(params) {
        const { planId, versionId, runId, generatedBy } = params;

        // Get all matches for this plan
        const matches = await PlannedActualMatch.find({ planId, versionId });

        if (matches.length === 0) {
            throw new Error('No matches found for this plan');
        }

        // Create report
        const reportId = `RPT-${Date.now()}`;
        const report = new ReconciliationReport({
            reportId,
            planId,
            versionId,
            runId,
            generatedBy,
            entries: matches.map(m => ({
                matchId: m.matchId,
                vesselId: m.vesselId,
                metrics: {
                    plannedTons: m.planned.plannedTons,
                    actualTons: m.actual.actualTons,
                    plannedDemurrageInr: m.planned.plannedDemurrageInr,
                    actualDemurrageInr: m.actual.demurrageInr,
                    costDeltaInr: m.deltas.costDeltaInr,
                    etaDriftHours: m.deltas.etaDriftHours,
                    dischargeRateVariancePct: m.deltas.dischargeRateVariancePct
                }
            }))
        });

        // Compute KPIs and top drivers
        report.computeKPIs(matches);
        report.computeTopDrivers(matches);

        await report.save();

        // Check if alert should be triggered
        await this.checkAlertThresholds(report);

        return report;
    }

    /**
     * Apply action to a match
     */
    async applyMatchAction(matchId, action, user, note = '') {
        const match = await PlannedActualMatch.findOne({ matchId });
        if (!match) throw new Error('Match not found');

        switch (action) {
            case 'ACCEPT':
                match.status = 'RECONCILED';
                match.reconciledBy = user;
                match.reconciledAt = new Date();
                break;
            case 'DISPUTE':
                match.status = 'DISPUTED';
                // Create dispute record
                const disputeId = `DSP-${Date.now()}`;
                await this.createDispute(match, disputeId, user, note);
                match.disputeId = disputeId;
                break;
            case 'ADJUST':
                match.status = 'ADJUSTED';
                match.reconciledBy = user;
                match.reconciledAt = new Date();
                break;
        }

        match.notes = note;
        await match.save();

        // Log audit
        await this.logAudit('MATCH_ACTION', { matchId, action, user, note });

        return match;
    }

    /**
     * Create dispute record
     */
    async createDispute(match, disputeId, user, reason) {
        const DisputeRecord = require('../models/DisputeRecord');

        const dispute = new DisputeRecord({
            disputeId,
            matchId: match.matchId,
            type: 'DEMURRAGE',
            raisedBy: user,
            claimedAmount: match.actual.demurrageInr,
            disputedAmount: match.deltas.costDeltaInr,
            reason
        });

        await dispute.save();
        return dispute;
    }

    /**
     * Check alert thresholds
     */
    async checkAlertThresholds(report) {
        const config = await this.getConfig();

        if (report.kpis.costDeltaPercent > config.thresholds.costDeltaAlertPct) {
            // Trigger alert
            try {
                const alertService = require('./alertService');
                await alertService.fireAlert({
                    type: 'PLAN_DEVIATION',
                    severity: 'WARN',
                    title: `Plan Deviation Alert - ${report.planId}`,
                    message: `Cost delta of ${report.kpis.costDeltaPercent.toFixed(1)}% exceeds threshold`,
                    resourceId: report.planId,
                    planId: report.planId,
                    payload: {
                        reportId: report.reportId,
                        costDeltaPercent: report.kpis.costDeltaPercent,
                        totalActualDemurrage: report.kpis.totalActualDemurrageInr
                    }
                });
            } catch (error) {
                console.error('Error triggering alert:', error);
            }
        }
    }

    /**
     * Get configuration
     */
    async getConfig() {
        let config = await ReconcileConfig.findOne({ configId: 'DEFAULT' });
        if (!config) {
            config = await ReconcileConfig.create({ configId: 'DEFAULT' });
        }
        return config;
    }

    /**
     * Log audit entry
     */
    async logAudit(action, data) {
        try {
            const AuditLog = require('../models/AuditLog');
            await AuditLog.create({
                action,
                module: 'RECONCILIATION',
                details: data,
                timestamp: new Date()
            });
        } catch (error) {
            console.error('Error logging audit:', error);
        }
    }

    /**
     * Get KPIs
     */
    async getKPIs(params = {}) {
        const { planId, versionId, startDate, endDate } = params;

        const query = {};
        if (planId) query.planId = planId;
        if (versionId) query.versionId = versionId;
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const matches = await PlannedActualMatch.find(query);

        // Aggregate KPIs
        const kpis = {
            totalMatches: matches.length,
            reconciledCount: matches.filter(m => m.status === 'RECONCILED').length,
            disputedCount: matches.filter(m => m.status === 'DISPUTED').length,
            pendingCount: matches.filter(m => m.status === 'PENDING_RECONCILE').length,
            totalPlannedTons: matches.reduce((sum, m) => sum + (m.planned.plannedTons || 0), 0),
            totalActualTons: matches.reduce((sum, m) => sum + (m.actual.actualTons || 0), 0),
            totalPlannedDemurrage: matches.reduce((sum, m) => sum + (m.planned.plannedDemurrageInr || 0), 0),
            totalActualDemurrage: matches.reduce((sum, m) => sum + (m.actual.demurrageInr || 0), 0),
            avgEtaDrift: matches.length > 0
                ? matches.reduce((sum, m) => sum + Math.abs(m.deltas.etaDriftHours || 0), 0) / matches.length
                : 0,
            onTimeDeliveryPct: matches.length > 0
                ? (matches.filter(m => Math.abs(m.deltas.etaDriftHours) < 8).length / matches.length) * 100
                : 0
        };

        return kpis;
    }
}

module.exports = new ReconcileService();
