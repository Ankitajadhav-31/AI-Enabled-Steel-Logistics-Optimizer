/**
 * Business Rule Service
 * CRUD, versioning, activation, simulation for business rules
 */

const { v4: uuidv4 } = require('uuid');
const BusinessRule = require('../models/BusinessRule');
const BusinessRuleVersion = require('../models/BusinessRuleVersion');
const RuleEvaluationLog = require('../models/RuleEvaluationLog');
const RuleAudit = require('../models/RuleAudit');
const ruleEvaluator = require('./ruleEvaluator');
const logger = require('../config/logger');

// Prometheus metrics
let client;
let evaluationsCounter;
let violationsCounter;
let evalLatencyHistogram;

try {
  client = require('./metrics').client;

  evaluationsCounter = new client.Counter({
    name: 'business_rules_evaluations_total',
    help: 'Total rule evaluations',
    labelNames: ['ruleId', 'result']
  });

  violationsCounter = new client.Counter({
    name: 'business_rules_violations_total',
    help: 'Total rule violations',
    labelNames: ['ruleId', 'severity']
  });

  evalLatencyHistogram = new client.Histogram({
    name: 'business_rules_eval_latency_seconds',
    help: 'Rule evaluation latency',
    labelNames: ['ruleId'],
    buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1]
  });
} catch (e) {
  logger.warn('Metrics client not available:', e.message);
}

class BusinessRuleService {
  /**
   * Create a new business rule
   */
  async createRule(data, userId) {
    const ruleId = data.ruleId || `R-${data.type}-${Date.now()}`;

    // Validate expression
    const validation = ruleEvaluator.validateExpression(data.expression);
    if (!validation.valid) {
      throw new Error(`Invalid expression: ${validation.errors.join(', ')}`);
    }

    const rule = new BusinessRule({
      ruleId,
      name: data.name,
      description: data.description,
      type: data.type,
      enabled: data.enabled !== false,
      scope: data.scope || 'GLOBAL',
      expression: data.expression,
      severityDefault: data.severityDefault || 'WARN',
      enforcement: data.enforcement || 'SOFT',
      escalation: data.escalation || [],
      cooldownMins: data.cooldownMins || 30,
      createdBy: userId,
      tags: data.tags || []
    });

    await rule.save();

    // Create initial version
    const version = await this.createVersion(ruleId, {
      expression: data.expression,
      notes: 'Initial version',
      status: 'DRAFT'
    }, userId);

    // Audit log
    await this._createAudit(ruleId, 'CREATE', userId, {
      after: rule.toObject()
    });

    logger.info(`[BusinessRuleService] Created rule ${ruleId}`);
    return { rule, version };
  }

  /**
   * Update a rule (creates new version)
   */
  async updateRule(ruleId, updates, userId) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) throw new Error('Rule not found');

    const before = rule.toObject();

    // Update allowed fields
    const allowedFields = ['name', 'description', 'enabled', 'severityDefault', 'enforcement', 'escalation', 'cooldownMins', 'tags'];
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        rule[field] = updates[field];
      }
    }

    // If expression changed, create new version
    if (updates.expression) {
      const validation = ruleEvaluator.validateExpression(updates.expression);
      if (!validation.valid) {
        throw new Error(`Invalid expression: ${validation.errors.join(', ')}`);
      }
      rule.expression = updates.expression;

      await this.createVersion(ruleId, {
        expression: updates.expression,
        notes: updates.notes || 'Updated expression',
        status: 'DRAFT'
      }, userId);
    }

    rule.updatedBy = userId;
    await rule.save();

    // Audit log
    await this._createAudit(ruleId, 'UPDATE', userId, {
      before,
      after: rule.toObject(),
      fieldsChanged: Object.keys(updates)
    });

    return rule;
  }

  /**
   * Create a new version
   */
  async createVersion(ruleId, data, userId) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) throw new Error('Rule not found');

    // Get next version number
    const lastVersion = await BusinessRuleVersion.findOne({ ruleId }).sort({ versionNumber: -1 });
    const versionNumber = lastVersion ? lastVersion.versionNumber + 1 : 1;
    const versionId = `${ruleId}-v${versionNumber}`;

    const version = new BusinessRuleVersion({
      versionId,
      ruleId,
      versionNumber,
      author: userId,
      expressionSnapshot: data.expression || rule.expression,
      notes: data.notes,
      status: data.status || 'DRAFT',
      diff: {
        previousVersionId: lastVersion?.versionId,
        fieldsChanged: ['expression']
      }
    });

    await version.save();
    return version;
  }

  /**
   * Activate a version
   */
  async activateVersion(ruleId, versionId, userId) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) throw new Error('Rule not found');

    const version = await BusinessRuleVersion.findOne({ versionId, ruleId });
    if (!version) throw new Error('Version not found');

    // Retire current active version
    if (rule.activeVersionId) {
      await BusinessRuleVersion.updateOne(
        { versionId: rule.activeVersionId },
        { status: 'RETIRED', retiredAt: new Date(), retiredBy: userId }
      );
    }

    // Activate new version
    version.status = 'ACTIVE';
    version.activatedAt = new Date();
    version.activatedBy = userId;
    version.effectiveFrom = new Date();
    await version.save();

    // Update rule
    rule.activeVersionId = versionId;
    rule.expression = version.expressionSnapshot;
    rule.updatedBy = userId;
    await rule.save();

    // Audit log
    await this._createAudit(ruleId, 'ACTIVATE', userId, {
      after: { versionId, versionNumber: version.versionNumber }
    }, versionId);

    logger.info(`[BusinessRuleService] Activated version ${versionId} for rule ${ruleId}`);
    return { rule, version };
  }

  /**
   * Deactivate a rule
   */
  async deactivateRule(ruleId, userId) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) throw new Error('Rule not found');

    rule.enabled = false;
    rule.updatedBy = userId;
    await rule.save();

    await this._createAudit(ruleId, 'DEACTIVATE', userId, {
      after: { enabled: false }
    });

    return rule;
  }

  /**
   * Simulate a rule against context
   */
  async simulate(ruleId, contextType, contextId, contextPayload, userId) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) throw new Error('Rule not found');

    const version = rule.activeVersionId
      ? await BusinessRuleVersion.findOne({ versionId: rule.activeVersionId })
      : await BusinessRuleVersion.findOne({ ruleId }).sort({ versionNumber: -1 });

    if (!version) throw new Error('No version found');

    const expression = version.expressionSnapshot || rule.expression;
    const result = await ruleEvaluator.evaluate(expression, contextPayload);

    // Log evaluation
    const logId = `LOG-${uuidv4()}`;
    await RuleEvaluationLog.create({
      logId,
      ruleId,
      versionId: version.versionId,
      contextType: contextType || 'SIMULATION',
      contextId: contextId || `SIM-${Date.now()}`,
      result,
      inputSnapshot: contextPayload,
      evaluatedBy: userId,
      triggerSource: 'MANUAL'
    });

    // Audit log
    await this._createAudit(ruleId, 'SIMULATE', userId, {
      after: { contextType, contextId, matched: result.matched }
    }, version.versionId);

    return {
      ruleId,
      versionId: version.versionId,
      ruleName: rule.name,
      severity: rule.severityDefault,
      result,
      expression
    };
  }

  /**
   * Evaluate multiple rules against context
   */
  async evaluateRules(ruleIds, context, userId, triggerSource = 'API') {
    const results = [];

    for (const ruleId of ruleIds) {
      try {
        const rule = await BusinessRule.findOne({ ruleId, enabled: true });
        if (!rule) continue;

        const startTime = Date.now();
        const expression = rule.expression;
        const result = await ruleEvaluator.evaluate(expression, context);
        const durationMs = Date.now() - startTime;

        // Log evaluation
        const logId = `LOG-${uuidv4()}`;
        await RuleEvaluationLog.create({
          logId,
          ruleId,
          versionId: rule.activeVersionId || 'current',
          contextType: context.contextType || 'RUNTIME',
          contextId: context.contextId,
          result,
          durationMs,
          evaluatedBy: userId,
          triggerSource
        });

        // Update metrics
        evaluationsCounter?.inc({ ruleId, result: result.matched ? 'TRUE' : 'FALSE' });
        evalLatencyHistogram?.observe({ ruleId }, durationMs / 1000);

        if (result.matched) {
          violationsCounter?.inc({ ruleId, severity: rule.severityDefault });
        }

        results.push({
          ruleId,
          ruleName: rule.name,
          type: rule.type,
          severity: rule.severityDefault,
          enforcement: rule.enforcement,
          result,
          durationMs
        });
      } catch (error) {
        logger.error(`[BusinessRuleService] Error evaluating rule ${ruleId}:`, error);
        results.push({
          ruleId,
          error: error.message,
          result: { matched: false, score: 0, evidence: { error: error.message } }
        });
      }
    }

    return results;
  }

  /**
   * Get all rules with filters
   */
  async getRules(filters = {}) {
    const query = {};

    if (filters.type) query.type = filters.type;
    if (filters.scope) query.scope = filters.scope;
    if (filters.enabled !== undefined) query.enabled = filters.enabled;
    if (filters.tags?.length) query.tags = { $in: filters.tags };

    const rules = await BusinessRule.find(query).sort({ createdAt: -1 });
    return rules;
  }

  /**
   * Get rule by ID with versions
   */
  async getRule(ruleId) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) return null;

    const versions = await BusinessRuleVersion.find({ ruleId }).sort({ versionNumber: -1 });
    return { rule, versions };
  }

  /**
   * Get rule versions
   */
  async getVersions(ruleId) {
    return BusinessRuleVersion.find({ ruleId }).sort({ versionNumber: -1 });
  }

  /**
   * Get evaluation logs
   */
  async getEvaluationLogs(ruleId, limit = 100) {
    return RuleEvaluationLog.find({ ruleId })
      .sort({ evaluatedAt: -1 })
      .limit(limit);
  }

  /**
   * Get audit trail
   */
  async getAuditTrail(ruleId, limit = 100) {
    return RuleAudit.find({ ruleId })
      .sort({ timestamp: -1 })
      .limit(limit);
  }

  /**
   * Create override (temporary exception)
   */
  async createOverride(ruleId, contextId, userId, reason, allowUntilMinutes = 60) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) throw new Error('Rule not found');

    const overrideId = `OVR-${uuidv4()}`;
    const allowUntil = new Date(Date.now() + allowUntilMinutes * 60 * 1000);

    // Store in memory (in production, use Redis)
    if (!this._overrides) this._overrides = new Map();
    this._overrides.set(`${ruleId}:${contextId}`, {
      overrideId,
      ruleId,
      contextId,
      userId,
      reason,
      allowUntil,
      createdAt: new Date()
    });

    // Audit log
    await this._createAudit(ruleId, 'OVERRIDE_CREATE', userId, {
      after: { overrideId, contextId, reason, allowUntil }
    });

    logger.info(`[BusinessRuleService] Created override ${overrideId} for rule ${ruleId}`);
    return { overrideId, allowUntil };
  }

  /**
   * Check if override exists
   */
  hasOverride(ruleId, contextId) {
    if (!this._overrides) return false;
    const override = this._overrides.get(`${ruleId}:${contextId}`);
    if (!override) return false;
    if (new Date() > override.allowUntil) {
      this._overrides.delete(`${ruleId}:${contextId}`);
      return false;
    }
    return true;
  }

  /**
   * Create audit entry
   */
  async _createAudit(ruleId, action, userId, diff, versionId = null) {
    const auditId = `AUD-${uuidv4()}`;
    await RuleAudit.create({
      auditId,
      ruleId,
      versionId,
      action,
      userId,
      diff
    });
  }

  /**
   * Delete rule (soft delete)
   */
  async deleteRule(ruleId, userId) {
    const rule = await BusinessRule.findOne({ ruleId });
    if (!rule) throw new Error('Rule not found');

    rule.enabled = false;
    rule.updatedBy = userId;
    await rule.save();

    await this._createAudit(ruleId, 'DELETE', userId, {
      before: { enabled: true },
      after: { enabled: false }
    });

    return rule;
  }
}

module.exports = new BusinessRuleService();
