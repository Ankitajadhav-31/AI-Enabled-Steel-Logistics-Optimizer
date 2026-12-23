/**
 * KPI Service
 * Compute and cache reconciliation KPIs
 */

const PlannedActualMatch = require('../models/PlannedActualMatch');
const ReconciliationReport = require('../models/ReconciliationReport');
const ReconcileConfig = require('../models/ReconcileConfig');

class KPIService {
    /**
     * Compute real-time KPIs
     */
    async computeKPIs(params = {}) {
        const { planId, versionId, startDate, endDate, plantId } = params;

        const query = {};
        if (planId) query.planId = planId;
        if (versionId) query.versionId = versionId;
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const matches = await PlannedActualMatch.find(query);

        return this.aggregateKPIs(matches);
    }

    /**
     * Aggregate KPIs from matches
     */
    aggregateKPIs(matches) {
        if (matches.length === 0) {
            return this.getEmptyKPIs();
        }

        let totalPlannedTons = 0;
        let totalActualTons = 0;
        let totalPlannedDemurrage = 0;
        let totalActualDemurrage = 0;
        let onTimeCount = 0;
        let adherenceCount = 0;
        let totalEtaDrift = 0;
        let totalDischargeVariance = 0;

        matches.forEach(match => {
            totalPlannedTons += match.planned?.plannedTons || 0;
            totalActualTons += match.actual?.actualTons || 0;
            totalPlannedDemurrage += match.planned?.plannedDemurrageInr || 0;
            totalActualDemurrage += match.actual?.demurrageInr || 0;

            const etaDrift = Math.abs(match.deltas?.etaDriftHours || 0);
            totalEtaDrift += etaDrift;

            // On-time delivery (ETA drift < 8 hours)
            if (etaDrift < 8) onTimeCount++;

            // Plan adherence
            const tonVariancePct = match.planned?.plannedTons
                ? Math.abs((match.deltas?.tonDelta || 0) / match.planned.plannedTons) * 100
                : 0;
            if (tonVariancePct < 5 && etaDrift < 8) adherenceCount++;

            // Discharge rate variance
            if (match.deltas?.dischargeRateVariancePct) {
                totalDischargeVariance += Math.abs(match.deltas.dischargeRateVariancePct);
            }
        });

        const totalMatches = matches.length;

        return {
            totalMatches,
            reconciledCount: matches.filter(m => m.status === 'RECONCILED').length,
            disputedCount: matches.filter(m => m.status === 'DISPUTED').length,
            pendingCount: matches.filter(m => m.status === 'PENDING_RECONCILE').length,
            adjustedCount: matches.filter(m => m.status === 'ADJUSTED').length,

            totalPlannedTons,
            totalActualTons,
            tonVariancePct: totalPlannedTons > 0
                ? ((totalActualTons - totalPlannedTons) / totalPlannedTons) * 100
                : 0,

            totalPlannedDemurrageInr: totalPlannedDemurrage,
            totalActualDemurrageInr: totalActualDemurrage,
            demurrageDeltaInr: totalActualDemurrage - totalPlannedDemurrage,
            costDeltaPercent: totalPlannedDemurrage > 0
                ? ((totalActualDemurrage - totalPlannedDemurrage) / totalPlannedDemurrage) * 100
                : 0,

            avgEtaDriftHours: totalMatches > 0 ? totalEtaDrift / totalMatches : 0,
            onTimeDeliveryPct: totalMatches > 0 ? (onTimeCount / totalMatches) * 100 : 0,
            planAdherencePct: totalMatches > 0 ? (adherenceCount / totalMatches) * 100 : 0,
            avgDischargeRateVariancePct: totalMatches > 0 ? totalDischargeVariance / totalMatches : 0,

            // Root cause breakdown
            rootCauseBreakdown: this.getRootCauseBreakdown(matches)
        };
    }

    /**
     * Get root cause breakdown
     */
    getRootCauseBreakdown(matches) {
        const breakdown = {};

        matches.forEach(match => {
            (match.rootCauses || []).forEach(cause => {
                if (!breakdown[cause]) {
                    breakdown[cause] = { count: 0, totalImpactInr: 0 };
                }
                breakdown[cause].count++;
                breakdown[cause].totalImpactInr += Math.abs(match.deltas?.costDeltaInr || 0);
            });
        });

        return Object.entries(breakdown)
            .map(([cause, data]) => ({ cause, ...data }))
            .sort((a, b) => b.totalImpactInr - a.totalImpactInr);
    }

    /**
     * Get empty KPIs structure
     */
    getEmptyKPIs() {
        return {
            totalMatches: 0,
            reconciledCount: 0,
            disputedCount: 0,
            pendingCount: 0,
            adjustedCount: 0,
            totalPlannedTons: 0,
            totalActualTons: 0,
            tonVariancePct: 0,
            totalPlannedDemurrageInr: 0,
            totalActualDemurrageInr: 0,
            demurrageDeltaInr: 0,
            costDeltaPercent: 0,
            avgEtaDriftHours: 0,
            onTimeDeliveryPct: 0,
            planAdherencePct: 0,
            avgDischargeRateVariancePct: 0,
            rootCauseBreakdown: []
        };
    }

    /**
     * Get KPIs by vessel
     */
    async getKPIsByVessel(params = {}) {
        const { planId, versionId } = params;

        const query = {};
        if (planId) query.planId = planId;
        if (versionId) query.versionId = versionId;

        const matches = await PlannedActualMatch.find(query);

        const byVessel = {};
        matches.forEach(match => {
            const vesselId = match.vesselId;
            if (!byVessel[vesselId]) {
                byVessel[vesselId] = [];
            }
            byVessel[vesselId].push(match);
        });

        return Object.entries(byVessel).map(([vesselId, vesselMatches]) => ({
            vesselId,
            ...this.aggregateKPIs(vesselMatches)
        }));
    }

    /**
     * Get KPIs by port
     */
    async getKPIsByPort(params = {}) {
        const { startDate, endDate } = params;

        const query = {};
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const matches = await PlannedActualMatch.find(query);

        const byPort = {};
        matches.forEach(match => {
            const portCode = match.planned?.portCode || 'UNKNOWN';
            if (!byPort[portCode]) {
                byPort[portCode] = [];
            }
            byPort[portCode].push(match);
        });

        return Object.entries(byPort).map(([portCode, portMatches]) => ({
            portCode,
            ...this.aggregateKPIs(portMatches)
        }));
    }

    /**
     * Get trend data
     */
    async getTrendData(params = {}) {
        const { days = 30, groupBy = 'day' } = params;

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        const matches = await PlannedActualMatch.find({
            createdAt: { $gte: startDate }
        }).sort({ createdAt: 1 });

        const trends = {};
        matches.forEach(match => {
            const date = new Date(match.createdAt);
            let key;

            if (groupBy === 'day') {
                key = date.toISOString().split('T')[0];
            } else if (groupBy === 'week') {
                const weekStart = new Date(date);
                weekStart.setDate(date.getDate() - date.getDay());
                key = weekStart.toISOString().split('T')[0];
            } else {
                key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            }

            if (!trends[key]) {
                trends[key] = [];
            }
            trends[key].push(match);
        });

        return Object.entries(trends).map(([period, periodMatches]) => ({
            period,
            ...this.aggregateKPIs(periodMatches)
        }));
    }
}

module.exports = new KPIService();
