/**
 * Cost Run Service
 * Centralized service for managing cost runs
 */

const CostRun = require('../models/CostRun');
const { v4: uuidv4 } = require('uuid');

class CostRunService {
    /**
     * Create a new cost run
     */
    static async createRun({
        runType,
        inputSnapshot,
        baseCostBreakdown,
        resultCostBreakdown,
        perVesselBreakdown = [],
        runnerUser,
        runnerRole,
        optimizerVersion = '1.0.0',
        runDurationMs = 0,
        runStatus = 'SUCCESS',
        runMetrics = {},
        tags = [],
        linkedScenarioIds = [],
        provenance = {},
        notes = ''
    }) {
        try {
            const runId = `RUN-${Date.now()}-${uuidv4().slice(0, 8)}`;

            const costRun = new CostRun({
                runId,
                runType,
                runTimestamp: new Date(),
                optimizerVersion,
                inputSnapshot,
                baseCostBreakdown,
                resultCostBreakdown,
                perVesselBreakdown,
                runDurationMs,
                runStatus,
                runnerUser,
                runnerRole,
                runMetrics,
                tags,
                linkedScenarioIds,
                provenance,
                notes
            });

            await costRun.save();
            return costRun;
        } catch (error) {
            console.error('Error creating cost run:', error);
            throw error;
        }
    }

    /**
     * Update run status
     */
    static async updateRunStatus(runId, status, errorMessage = null) {
        try {
            const costRun = await CostRun.findOne({ runId });
            if (!costRun) {
                throw new Error(`Cost run ${runId} not found`);
            }

            costRun.runStatus = status;
            if (errorMessage) {
                costRun.errorMessage = errorMessage;
            }

            await costRun.save();
            return costRun;
        } catch (error) {
            console.error('Error updating run status:', error);
            throw error;
        }
    }

    /**
     * Get runs by plan
     */
    static async getRunsByPlan(planId, options = {}) {
        try {
            return await CostRun.findByPlanId(planId, options);
        } catch (error) {
            console.error('Error fetching runs by plan:', error);
            throw error;
        }
    }

    /**
     * Get runs by vessel
     */
    static async getRunsByVessel(vesselId, options = {}) {
        try {
            return await CostRun.findByVessel(vesselId, options);
        } catch (error) {
            console.error('Error fetching runs by vessel:', error);
            throw error;
        }
    }

    /**
     * Archive a run
     */
    static async archiveRun(runId, archivedLocation = 's3://archive/cost-runs') {
        try {
            const costRun = await CostRun.findOne({ runId });
            if (!costRun) {
                throw new Error(`Cost run ${runId} not found`);
            }

            costRun.archived = true;
            costRun.archivedAt = new Date();
            costRun.archivedLocation = archivedLocation;

            await costRun.save();
            return costRun;
        } catch (error) {
            console.error('Error archiving run:', error);
            throw error;
        }
    }

    /**
     * Get cost comparison between runs
     */
    static async compareCosts(runId1, runId2) {
        try {
            const [run1, run2] = await Promise.all([
                CostRun.findOne({ runId: runId1 }),
                CostRun.findOne({ runId: runId2 })
            ]);

            if (!run1 || !run2) {
                throw new Error('One or both runs not found');
            }

            const comparison = {
                run1: {
                    runId: run1.runId,
                    totalCost: run1.resultCostBreakdown.totalCostInr,
                    components: run1.resultCostBreakdown.components
                },
                run2: {
                    runId: run2.runId,
                    totalCost: run2.resultCostBreakdown.totalCostInr,
                    components: run2.resultCostBreakdown.components
                },
                delta: {
                    totalDelta: run2.resultCostBreakdown.totalCostInr - run1.resultCostBreakdown.totalCostInr,
                    percentDelta: ((run2.resultCostBreakdown.totalCostInr - run1.resultCostBreakdown.totalCostInr) / run1.resultCostBreakdown.totalCostInr) * 100,
                    componentDeltas: {}
                }
            };

            // Calculate component deltas
            const components = Object.keys(run1.resultCostBreakdown.components);
            components.forEach(component => {
                const cost1 = run1.resultCostBreakdown.components[component] || 0;
                const cost2 = run2.resultCostBreakdown.components[component] || 0;
                comparison.delta.componentDeltas[component] = cost2 - cost1;
            });

            return comparison;
        } catch (error) {
            console.error('Error comparing costs:', error);
            throw error;
        }
    }

    /**
     * Get run statistics
     */
    static async getStatistics(dateRange = {}) {
        try {
            return await CostRun.getRunStats(dateRange);
        } catch (error) {
            console.error('Error fetching run statistics:', error);
            throw error;
        }
    }

    /**
     * Get cost trends over time
     */
    static async getCostTrends(planId, limit = 10) {
        try {
            const runs = await CostRun.find({
                'inputSnapshot.planId': planId,
                archived: false
            })
                .sort({ runTimestamp: -1 })
                .limit(limit);

            return runs.map(run => ({
                runId: run.runId,
                timestamp: run.runTimestamp,
                totalCost: run.resultCostBreakdown.totalCostInr,
                runType: run.runType,
                costDelta: run.costDelta
            }));
        } catch (error) {
            console.error('Error fetching cost trends:', error);
            throw error;
        }
    }
}

module.exports = CostRunService;
