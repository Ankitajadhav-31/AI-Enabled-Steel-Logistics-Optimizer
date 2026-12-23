/**
 * Plan Lifecycle Service
 * Core business logic for plan lifecycle management
 */

const { v4: uuidv4 } = require('uuid');
const Plan = require('../models/Plan');
const PlanVersion = require('../models/PlanVersion');
const PlanLifecycleLog = require('../models/PlanLifecycleLog');
const PlanLock = require('../models/PlanLock');
const { PLAN_STATES, isValidTransition, canUserTransition } = require('../constants/planStates');
const redis = require('../config/redis');
const { emitPlanEvent } = require('../sockets/socketServer');
const { incrementCounter, recordHistogram } = require('../utils/metrics');
const logger = require('../utils/logger');

class PlanLifecycleService {
    /**
     * Create a new draft plan
     */
    async createDraft(planMeta, author) {
        const planId = `PLAN-${Date.now()}-${uuidv4().substring(0, 8)}`;
        const versionId = `${planId}-v1`;

        const plan = new Plan({
            planId,
            name: planMeta.name,
            currentVersionId: versionId,
            status: PLAN_STATES.DRAFT,
            owners: [author, ...(planMeta.owners || [])],
            tags: planMeta.tags || [],
            coverage: planMeta.coverage || { plants: [], ports: [] }
        });

        const planVersion = new PlanVersion({
            versionId,
            planId,
            versionNumber: 1,
            author,
            planSnapshot: planMeta.planSnapshot || {},
            notes: planMeta.notes || 'Initial draft',
            statusLabel: PLAN_STATES.DRAFT
        });

        await plan.save();
        await planVersion.save();

        await this._logTransition(planId, versionId, 'NONE', PLAN_STATES.DRAFT, author, 'Created initial plan');

        incrementCounter('plan_versions_created_total', { status: 'DRAFT' });
        emitPlanEvent(planId, { type: 'plan:created', planId, versionId, by: author });

        logger.info('Plan draft created', { planId, versionId, author });

        return { plan, version: planVersion };
    }

    /**
     * Update draft - creates new version
     */
    async updateDraft(planId, changes, author) {
        const plan = await Plan.findOne({ planId });
        if (!plan) throw new Error('Plan not found');

        if (plan.status !== PLAN_STATES.DRAFT && plan.status !== PLAN_STATES.SIMULATED) {
            throw new Error(`Cannot update plan in ${plan.status} state`);
        }

        const latestVersion = await PlanVersion.getLatestVersion(planId);
        const newVersionNumber = latestVersion.versionNumber + 1;
        const versionId = `${planId}-v${newVersionNumber}`;

        const newVersion = new PlanVersion({
            versionId,
            planId,
            versionNumber: newVersionNumber,
            author,
            planSnapshot: changes.planSnapshot || latestVersion.planSnapshot,
            notes: changes.notes || `Updated draft v${newVersionNumber}`,
            statusLabel: PLAN_STATES.DRAFT
        });

        await newVersion.save();

        plan.currentVersionId = versionId;
        plan.status = PLAN_STATES.DRAFT;
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(planId, versionId, latestVersion.statusLabel, PLAN_STATES.DRAFT, author, 'Updated draft');

        incrementCounter('plan_versions_created_total', { status: 'DRAFT' });
        emitPlanEvent(planId, { type: 'plan:updated', planId, versionId, by: author });

        logger.info('Plan draft updated', { planId, versionId, author });

        return { plan, version: newVersion };
    }

    /**
     * Simulate plan version
     */
    async simulatePlanVersion(versionId, actor) {
        const startTime = Date.now();
        const version = await PlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');

        const plan = await Plan.findOne({ planId: version.planId });
        if (!plan) throw new Error('Plan not found');

        // Call optimizer adapter (mock for now)
        const costBreakdown = await this._runSimulation(version.planSnapshot);
        const runRef = `RUN-${Date.now()}-${uuidv4().substring(0, 8)}`;

        version.costBreakdown = costBreakdown;
        version.runRefs.push(runRef);
        version.statusLabel = PLAN_STATES.SIMULATED;
        await version.save();

        plan.status = PLAN_STATES.SIMULATED;
        plan.currentVersionId = versionId;
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(
            version.planId,
            versionId,
            PLAN_STATES.DRAFT,
            PLAN_STATES.SIMULATED,
            actor,
            `Simulation completed (run: ${runRef})`,
            { runRef, durationMs: Date.now() - startTime }
        );

        incrementCounter('plan_transitions_total', { from: 'DRAFT', to: 'SIMULATED' });
        recordHistogram('plan_simulation_duration_seconds', (Date.now() - startTime) / 1000);
        emitPlanEvent(version.planId, { type: 'plan:simulated', planId: version.planId, versionId, by: actor, costBreakdown });

        logger.info('Plan simulated', { planId: version.planId, versionId, actor, runRef });

        return { version, costBreakdown, runRef };
    }

    /**
     * Submit for approval
     */
    async submitForApproval(versionId, submitter, submitterRole) {
        const version = await PlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');

        if (version.statusLabel !== PLAN_STATES.SIMULATED) {
            throw new Error('Can only submit simulated plans');
        }

        const plan = await Plan.findOne({ planId: version.planId });

        // Run policy checks (stub)
        const policyResult = await this._checkPolicies(version);
        if (policyResult.violations.length > 0 && policyResult.blocking) {
            throw new Error(`Policy violations: ${policyResult.violations.join(', ')}`);
        }

        // Create approval request (stub - integrate with approvalService)
        const approvalRequestId = `AR-${Date.now()}-${uuidv4().substring(0, 8)}`;

        version.statusLabel = PLAN_STATES.SUBMITTED;
        version.meta.approvalRequestId = approvalRequestId;
        version.meta.policyViolations = policyResult.violations;
        await version.save();

        plan.status = PLAN_STATES.SUBMITTED;
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(
            version.planId,
            versionId,
            PLAN_STATES.SIMULATED,
            PLAN_STATES.SUBMITTED,
            submitter,
            'Submitted for approval',
            { approvalRequestId, policyViolations: policyResult.violations }
        );

        incrementCounter('plan_transitions_total', { from: 'SIMULATED', to: 'SUBMITTED' });
        emitPlanEvent(version.planId, { type: 'plan:submitted', planId: version.planId, versionId, by: submitter });

        logger.info('Plan submitted for approval', { planId: version.planId, versionId, submitter, approvalRequestId });

        return { version, approvalRequestId, policyResult };
    }

    /**
     * Approval callback
     */
    async onApprovalApproved(requestId, approver) {
        const version = await PlanVersion.findOne({ 'meta.approvalRequestId': requestId });
        if (!version) throw new Error('Version not found for approval request');

        const plan = await Plan.findOne({ planId: version.planId });

        version.statusLabel = PLAN_STATES.APPROVED;
        await version.save();

        plan.status = PLAN_STATES.APPROVED;
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(
            version.planId,
            version.versionId,
            PLAN_STATES.SUBMITTED,
            PLAN_STATES.APPROVED,
            approver,
            'Approved by manager',
            { approvalRequestId: requestId }
        );

        incrementCounter('plan_transitions_total', { from: 'SUBMITTED', to: 'APPROVED' });
        emitPlanEvent(version.planId, { type: 'plan:approved', planId: version.planId, versionId: version.versionId, by: approver });

        logger.info('Plan approved', { planId: version.planId, versionId: version.versionId, approver, requestId });

        return { version, plan };
    }

    /**
     * Activate plan version
     */
    async activatePlanVersion(versionId, actor, activeFrom = new Date()) {
        const startTime = Date.now();
        const version = await PlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');

        if (version.statusLabel !== PLAN_STATES.APPROVED) {
            throw new Error('Can only activate approved plans');
        }

        const plan = await Plan.findOne({ planId: version.planId });

        version.statusLabel = PLAN_STATES.ACTIVE;
        await version.save();

        plan.currentVersionId = versionId;
        plan.status = PLAN_STATES.ACTIVE;
        plan.activeFrom = activeFrom;
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(
            version.planId,
            versionId,
            PLAN_STATES.APPROVED,
            PLAN_STATES.ACTIVE,
            actor,
            'Activated for execution',
            { activeFrom }
        );

        incrementCounter('plan_transitions_total', { from: 'APPROVED', to: 'ACTIVE' });
        recordHistogram('plan_activation_latency_seconds', (Date.now() - startTime) / 1000);
        emitPlanEvent(version.planId, { type: 'plan:activated', planId: version.planId, versionId, by: actor, activeFrom });

        logger.info('Plan activated', { planId: version.planId, versionId, actor, activeFrom });

        return { version, plan };
    }

    /**
     * Complete plan version
     */
    async completePlanVersion(versionId, summary, actor) {
        const version = await PlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');

        const plan = await Plan.findOne({ planId: version.planId });

        version.statusLabel = PLAN_STATES.COMPLETED;
        version.meta.completionSummary = summary;
        await version.save();

        plan.status = PLAN_STATES.COMPLETED;
        plan.activeTo = new Date();
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(
            version.planId,
            versionId,
            PLAN_STATES.ACTIVE,
            PLAN_STATES.COMPLETED,
            actor,
            'Plan execution completed',
            { summary }
        );

        incrementCounter('plan_transitions_total', { from: 'ACTIVE', to: 'COMPLETED' });
        emitPlanEvent(version.planId, { type: 'plan:completed', planId: version.planId, versionId, by: actor });

        logger.info('Plan completed', { planId: version.planId, versionId, actor });

        return { version, plan };
    }

    /**
     * Archive plan version
     */
    async archivePlanVersion(versionId, actor) {
        const version = await PlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');

        const plan = await Plan.findOne({ planId: version.planId });

        version.archived = true;
        version.archivedAt = new Date();
        version.statusLabel = PLAN_STATES.ARCHIVED;
        await version.save();

        plan.status = PLAN_STATES.ARCHIVED;
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(
            version.planId,
            versionId,
            version.statusLabel,
            PLAN_STATES.ARCHIVED,
            actor,
            'Plan archived'
        );

        incrementCounter('plan_transitions_total', { to: 'ARCHIVED' });
        emitPlanEvent(version.planId, { type: 'plan:archived', planId: version.planId, versionId, by: actor });

        logger.info('Plan archived', { planId: version.planId, versionId, actor });

        return { version, plan };
    }

    /**
     * Force transition (admin override)
     */
    async forceTransition(versionId, targetState, actor, reason) {
        const version = await PlanVersion.findOne({ versionId });
        if (!version) throw new Error('Version not found');

        const plan = await Plan.findOne({ planId: version.planId });
        const fromState = version.statusLabel;

        version.statusLabel = targetState;
        version.meta.forceTransition = { from: fromState, to: targetState, by: actor, reason, at: new Date() };
        await version.save();

        plan.status = targetState;
        plan.lastUpdated = new Date();
        await plan.save();

        await this._logTransition(
            version.planId,
            versionId,
            fromState,
            targetState,
            actor,
            `FORCE TRANSITION: ${reason}`,
            { forced: true }
        );

        incrementCounter('plan_transitions_total', { from: fromState, to: targetState, forced: 'true' });
        emitPlanEvent(version.planId, { type: 'plan:force_transition', planId: version.planId, versionId, from: fromState, to: targetState, by: actor });

        logger.warn('Plan force transition', { planId: version.planId, versionId, from: fromState, to: targetState, actor, reason });

        return { version, plan };
    }

    /**
     * Get plan history
     */
    async getPlanHistory(planId) {
        const plan = await Plan.findOne({ planId });
        if (!plan) throw new Error('Plan not found');

        const versions = await PlanVersion.findByPlan(planId);
        const logs = await PlanLifecycleLog.findByPlan(planId);

        return { plan, versions, logs };
    }

    /**
     * Acquire lock
     */
    async acquireLock(planId, userId, ttlSeconds = 300, metadata = {}) {
        const lockId = `LOCK-${planId}-${Date.now()}`;
        const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

        // Check existing lock
        const existingLock = await PlanLock.findActiveLock(planId);
        if (existingLock && existingLock.userId !== userId) {
            throw new Error(`Plan locked by user ${existingLock.userId} until ${existingLock.expiresAt}`);
        }

        // Try Redis first (optional - gracefully degrades if Redis unavailable)
        const redisKey = `plan:lock:${planId}`;
        try {
            await redis.set(redisKey, userId, { EX: ttlSeconds });
        } catch (err) {
            logger.warn('Redis lock failed, using DB only', { error: err.message });
        }

        const lock = new PlanLock({
            lockId,
            planId,
            userId,
            expiresAt,
            metadata
        });

        await lock.save();

        incrementCounter('plan_edit_lock_acquired_total', { planId });
        logger.info('Lock acquired', { planId, userId, lockId, expiresAt });

        return lock;
    }

    /**
     * Release lock
     */
    async releaseLock(planId, userId) {
        const lock = await PlanLock.findActiveLock(planId);
        if (!lock) return { released: false, reason: 'No active lock' };

        if (lock.userId !== userId) {
            throw new Error('Cannot release lock owned by another user');
        }

        await PlanLock.deleteOne({ lockId: lock.lockId });
        await redis.del(`plan:lock:${planId}`);

        logger.info('Lock released', { planId, userId, lockId: lock.lockId });

        return { released: true, lockId: lock.lockId };
    }

    /**
     * Internal: Log transition
     */
    async _logTransition(planId, versionId, fromState, toState, triggeredBy, reason, metadata = {}) {
        const eventId = `PL-EVT-${Date.now()}-${uuidv4().substring(0, 8)}`;

        const log = new PlanLifecycleLog({
            eventId,
            planId,
            versionId,
            fromState,
            toState,
            triggeredBy,
            reason,
            metadata
        });

        await log.save();
        return log;
    }

    /**
     * Internal: Run simulation (stub)
     */
    async _runSimulation(planSnapshot) {
        // Mock simulation - integrate with optimizerAdapter
        await new Promise(resolve => setTimeout(resolve, 500));

        return {
            totalCostInr: Math.floor(Math.random() * 100000000) + 50000000,
            components: {
                oceanFreightInr: Math.floor(Math.random() * 30000000) + 20000000,
                portHandlingInr: Math.floor(Math.random() * 10000000) + 5000000,
                railwayFreightInr: Math.floor(Math.random() * 15000000) + 10000000,
                demurrageInr: Math.floor(Math.random() * 8000000) + 2000000,
                storageInr: Math.floor(Math.random() * 3000000) + 1000000
            }
        };
    }

    /**
     * Internal: Check policies (stub)
     */
    async _checkPolicies(version) {
        // Mock policy check - integrate with policyEngine
        return {
            violations: [],
            blocking: false,
            warnings: []
        };
    }
}

module.exports = new PlanLifecycleService();
