/**
 * Monthly Plan Service
 * Manages monthly allocation plans and versions
 */

const MonthlyPlan = require('../models/MonthlyPlan');
const MonthlyPlanVersion = require('../models/MonthlyPlanVersion');
const MonthlyToDailyLink = require('../models/MonthlyToDailyLink');
const DailySchedule = require('../models/DailySchedule');
const auditService = require('./auditService');
const logger = require('../config/logger');

class MonthlyPlanService {
    /**
     * Create a new monthly plan
     */
    async createPlan(data, userId) {
        const planId = `MP-${data.periodStart.substring(0, 7).replace('-', '')}`;

        const plan = new MonthlyPlan({
            planId,
            name: data.name,
            periodStart: new Date(data.periodStart),
            periodEnd: new Date(data.periodEnd),
            createdBy: userId,
            status: 'DRAFT',
            tags: data.tags || [],
            allocationLines: data.allocationLines || []
        });

        // Calculate initial KPIs
        plan.kpiSummary = {
            totalPlannedTons: plan.allocationLines.reduce((sum, l) => sum + l.monthlyTons, 0),
            totalActualTons: 0,
            variancePercent: 0,
            lastUpdated: new Date()
        };

        await plan.save();

        // Create initial version
        const version = await this.createVersion(planId, userId, 'Initial version');
        plan.versionPointer = version.versionId;
        await plan.save();

        await auditService.log({
            action: 'MONTHLY_PLAN_CREATED',
            resourceType: 'MonthlyPlan',
            resourceId: planId,
            userId,
            details: { name: data.name, periodStart: data.periodStart, periodEnd: data.periodEnd }
        });

        return { plan, version };
    }

    /**
     * Create a new version of a monthly plan
     */
    async createVersion(planId, userId, notes = '', parentVersionId = null) {
        const plan = await MonthlyPlan.findOne({ planId });
        if (!plan) throw new Error('Plan not found');

        // Get next version number
        const lastVersion = await MonthlyPlanVersion.findOne({ planId }).sort({ versionNumber: -1 });
        const versionNumber = lastVersion ? lastVersion.versionNumber + 1 : 1;
        const versionId = `${planId}-v${versionNumber}`;

        const version = new MonthlyPlanVersion({
            versionId,
            planId,
            versionNumber,
            author: userId,
            snapshot: {
                allocationLines: plan.allocationLines,
                constraints: {},
                costParams: {}
            },
            statusLabel: 'DRAFT',
            notes,
            parentVersionId
        });

        await version.save();

        await auditService.log({
            action: 'MONTHLY_VERSION_CREATED',
            resourceType: 'MonthlyPlanVersion',
            resourceId: versionId,
            userId,
            details: { planId, versionNumber }
        });

        return version;
    }

    /**
     * Update a version (only if DRAFT)
     */
    async updateVersion(versionId, updates, userId) {
        const version = await MonthlyPlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');
        if (version.statusLabel !== 'DRAFT') {
            throw new Error('Can only update DRAFT versions');
        }

        if (updates.allocationLines) {
            version.snapshot.allocationLines = updates.allocationLines;
        }
        if (updates.constraints) {
            version.snapshot.constraints = { ...version.snapshot.constraints, ...updates.constraints };
        }
        if (updates.costParams) {
            version.snapshot.costParams = { ...version.snapshot.costParams, ...updates.costParams };
        }
        if (updates.notes) {
            version.notes = updates.notes;
        }

        await version.save();

        // Update parent plan's allocation lines
        const plan = await MonthlyPlan.findOne({ planId: version.planId });
        if (plan && updates.allocationLines) {
            plan.allocationLines = updates.allocationLines;
            plan.kpiSummary.totalPlannedTons = updates.allocationLines.reduce((sum, l) => sum + l.monthlyTons, 0);
            plan.kpiSummary.lastUpdated = new Date();
            await plan.save();
        }

        return version;
    }

    /**
     * Simulate a version (calls optimizer for cost/KPI estimates)
     */
    async simulateVersion(versionId, userId) {
        const version = await MonthlyPlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');

        // Simulate costs and KPIs (simplified calculation)
        const allocationLines = version.snapshot.allocationLines;
        const totalTons = allocationLines.reduce((sum, l) => sum + l.monthlyTons, 0);

        // Simplified cost estimation
        const costBreakdown = {
            oceanFreight: totalTons * 15, // ₹15/ton
            portHandling: totalTons * 8,
            railFreight: totalTons * 12,
            storage: totalTons * 2,
            demurrage: totalTons * 0.5
        };

        version.simulationResults = {
            runAt: new Date(),
            totalCost: Object.values(costBreakdown).reduce((a, b) => a + b, 0),
            costBreakdown,
            kpis: {
                avgDeliveryDays: 7 + Math.random() * 3,
                onTimePercent: 85 + Math.random() * 10,
                utilizationPercent: 75 + Math.random() * 15,
                demurrageRisk: Math.random() * 30
            },
            bottlenecks: this._identifyBottlenecks(allocationLines),
            feasible: true
        };

        version.statusLabel = 'SIMULATED';
        await version.save();

        await auditService.log({
            action: 'MONTHLY_VERSION_SIMULATED',
            resourceType: 'MonthlyPlanVersion',
            resourceId: versionId,
            userId,
            details: { totalCost: version.simulationResults.totalCost }
        });

        return version;
    }

    /**
     * Submit version for approval
     */
    async submitForApproval(versionId, userId) {
        const version = await MonthlyPlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');
        if (!['DRAFT', 'SIMULATED'].includes(version.statusLabel)) {
            throw new Error('Version must be DRAFT or SIMULATED to submit');
        }

        version.statusLabel = 'PENDING_APPROVAL';
        await version.save();

        // Update plan status
        await MonthlyPlan.updateOne({ planId: version.planId }, { status: 'SUBMITTED' });

        await auditService.log({
            action: 'MONTHLY_VERSION_SUBMITTED',
            resourceType: 'MonthlyPlanVersion',
            resourceId: versionId,
            userId
        });

        return version;
    }

    /**
     * Approve a version
     */
    async approveVersion(versionId, userId, comment = '') {
        const version = await MonthlyPlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');
        if (version.statusLabel !== 'PENDING_APPROVAL') {
            throw new Error('Version must be PENDING_APPROVAL');
        }

        version.approvals.push({
            approver: userId,
            action: 'APPROVE',
            comment,
            timestamp: new Date()
        });
        version.statusLabel = 'APPROVED';
        await version.save();

        // Update plan
        await MonthlyPlan.updateOne(
            { planId: version.planId },
            { status: 'APPROVED', approvedBy: userId, approvedAt: new Date() }
        );

        await auditService.log({
            action: 'MONTHLY_VERSION_APPROVED',
            resourceType: 'MonthlyPlanVersion',
            resourceId: versionId,
            userId
        });

        return version;
    }

    /**
     * Activate a version (makes it the current active plan)
     */
    async activateVersion(versionId, userId) {
        const version = await MonthlyPlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');
        if (version.statusLabel !== 'APPROVED') {
            throw new Error('Version must be APPROVED to activate');
        }

        // Mark previous versions as superseded
        await MonthlyPlanVersion.updateMany(
            { planId: version.planId, versionId: { $ne: versionId }, statusLabel: 'APPROVED' },
            { statusLabel: 'SUPERSEDED' }
        );

        // Update plan
        const plan = await MonthlyPlan.findOne({ planId: version.planId });
        plan.status = 'ACTIVE';
        plan.versionPointer = versionId;
        plan.activatedAt = new Date();
        plan.allocationLines = version.snapshot.allocationLines;
        await plan.save();

        await auditService.log({
            action: 'MONTHLY_VERSION_ACTIVATED',
            resourceType: 'MonthlyPlanVersion',
            resourceId: versionId,
            userId
        });

        return { version, plan };
    }

    /**
     * Get KPIs for a monthly plan
     */
    async getKPIs(planId) {
        const plan = await MonthlyPlan.findOne({ planId });
        if (!plan) throw new Error('Plan not found');

        // Get cumulative actuals from daily links
        const links = await MonthlyToDailyLink.aggregate([
            { $match: { monthlyPlanId: planId } },
            {
                $group: {
                    _id: '$monthlyLineId',
                    totalPlanned: { $sum: '$plannedTons' },
                    totalActual: { $sum: '$actualTons' },
                    assignmentCount: { $sum: 1 },
                    completedCount: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
                    exceptionCount: { $sum: { $cond: ['$hasException', 1, 0] } }
                }
            }
        ]);

        const lineKpis = {};
        for (const link of links) {
            lineKpis[link._id] = {
                planned: link.totalPlanned,
                actual: link.totalActual,
                variance: link.totalActual - link.totalPlanned,
                variancePercent: link.totalPlanned > 0 ? ((link.totalActual - link.totalPlanned) / link.totalPlanned) * 100 : 0,
                completionRate: link.assignmentCount > 0 ? (link.completedCount / link.assignmentCount) * 100 : 0,
                exceptionRate: link.assignmentCount > 0 ? (link.exceptionCount / link.assignmentCount) * 100 : 0
            };
        }

        return {
            planId,
            period: { start: plan.periodStart, end: plan.periodEnd },
            summary: plan.kpiSummary,
            lineKpis,
            lastUpdated: new Date()
        };
    }

    /**
     * Identify bottlenecks in allocation
     */
    _identifyBottlenecks(allocationLines) {
        const bottlenecks = [];
        const portLoads = {};

        for (const line of allocationLines) {
            const primaryPort = line.portPreference[0];
            portLoads[primaryPort] = (portLoads[primaryPort] || 0) + line.monthlyTons;
        }

        // Check for overloaded ports
        for (const [port, tons] of Object.entries(portLoads)) {
            if (tons > 150000) {
                bottlenecks.push({
                    type: 'PORT_CAPACITY',
                    location: port,
                    severity: tons > 200000 ? 'HIGH' : 'MEDIUM',
                    description: `Port ${port} allocated ${tons} tons, may exceed capacity`
                });
            }
        }

        return bottlenecks;
    }
}

module.exports = new MonthlyPlanService();
