/**
 * Rule Evaluator Service
 * Safe DSL interpreter for business rules (no eval)
 */

const {
    COMPARISON_OPERATORS,
    MATH_OPERATORS,
    BOOLEAN_OPERATORS,
    AGGREGATION_FUNCTIONS
} = require('../constants/ruleDsl');
const logger = require('../config/logger');

class RuleEvaluator {
    constructor() {
        this.cache = new Map(); // In-memory cache fallback
        this.cacheEnabled = true;
        this.cacheTTL = 5 * 60 * 1000; // 5 minutes
    }

    /**
     * Evaluate a rule expression against context
     * @param {Object} expression - DSL expression
     * @param {Object} context - Evaluation context
     * @param {Date} now - Current time for windowed aggregations
     * @returns {Object} { matched: bool, score: number, evidence: {}, durationMs }
     */
    async evaluate(expression, context, now = new Date()) {
        const startTime = Date.now();
        const evidence = {};

        try {
            const result = await this._evaluateNode(expression, context, evidence, now);
            const matched = Boolean(result);

            return {
                matched,
                score: matched ? 1 : 0,
                evidence,
                durationMs: Date.now() - startTime
            };
        } catch (error) {
            logger.error('[RuleEvaluator] Evaluation error:', error);
            return {
                matched: false,
                score: 0,
                evidence: { error: error.message },
                durationMs: Date.now() - startTime,
                errorMessage: error.message
            };
        }
    }

    /**
     * Evaluate a single node in the expression tree
     */
    async _evaluateNode(node, context, evidence, now) {
        if (node === null || node === undefined) {
            return false;
        }

        // Boolean operators
        if (node.and) {
            return this._evaluateAnd(node.and, context, evidence, now);
        }
        if (node.or) {
            return this._evaluateOr(node.or, context, evidence, now);
        }
        if (node.not) {
            const result = await this._evaluateNode(node.not, context, evidence, now);
            return !result;
        }

        // Function operators
        if (node.in) {
            return this._evaluateIn(node.in, context, evidence);
        }
        if (node.exists) {
            return this._evaluateExists(node.exists, context, evidence);
        }
        if (node.contains) {
            return this._evaluateContains(node.contains, context, evidence);
        }

        // Aggregation
        if (node.agg) {
            return this._evaluateAggregation(node, context, evidence, now);
        }

        // Comparison
        if (node.op && COMPARISON_OPERATORS.includes(node.op)) {
            return this._evaluateComparison(node, context, evidence, now);
        }

        // Direct value
        if (typeof node === 'string') {
            return this._resolveValue(node, context);
        }
        if (typeof node === 'number' || typeof node === 'boolean') {
            return node;
        }

        logger.warn('[RuleEvaluator] Unknown node type:', node);
        return false;
    }

    /**
     * Evaluate AND operator
     */
    async _evaluateAnd(conditions, context, evidence, now) {
        for (const condition of conditions) {
            const result = await this._evaluateNode(condition, context, evidence, now);
            if (!result) {
                return false;
            }
        }
        return true;
    }

    /**
     * Evaluate OR operator
     */
    async _evaluateOr(conditions, context, evidence, now) {
        for (const condition of conditions) {
            const result = await this._evaluateNode(condition, context, evidence, now);
            if (result) {
                return true;
            }
        }
        return false;
    }

    /**
     * Evaluate IN function
     */
    _evaluateIn(node, context, evidence) {
        const lhs = this._resolveValue(node.lhs, context);
        const rhs = Array.isArray(node.rhs) ? node.rhs : [node.rhs];
        const result = rhs.includes(lhs);
        evidence[`in_${node.lhs}`] = { value: lhs, inList: rhs, matched: result };
        return result;
    }

    /**
     * Evaluate EXISTS function
     */
    _evaluateExists(node, context, evidence) {
        const value = this._resolveValue(node.lhs, context);
        const exists = value !== undefined && value !== null;
        evidence[`exists_${node.lhs}`] = { exists, value };
        return exists;
    }

    /**
     * Evaluate CONTAINS function
     */
    _evaluateContains(node, context, evidence) {
        const lhs = this._resolveValue(node.lhs, context);
        const rhs = node.rhs;
        if (typeof lhs !== 'string') return false;
        const result = lhs.toLowerCase().includes(String(rhs).toLowerCase());
        evidence[`contains_${node.lhs}`] = { value: lhs, search: rhs, matched: result };
        return result;
    }

    /**
     * Evaluate aggregation expression
     */
    async _evaluateAggregation(node, context, evidence, now) {
        const { agg, metric, windowHours, windowDays, op, rhs } = node;

        // Special case: exists_call for Haldia-second rule
        if (agg === 'exists_call' && rhs === 'HALDIA_AS_FIRST') {
            return this._checkHaldiaFirst(context, evidence);
        }

        // Get data for aggregation
        const data = this._resolveValue(metric, context);

        if (!data) {
            evidence[`agg_${agg}_${metric}`] = { error: 'No data found' };
            return false;
        }

        // Calculate aggregation
        let aggValue;
        const values = Array.isArray(data) ? data : [data];
        const numericValues = values.map(v => typeof v === 'number' ? v : parseFloat(v)).filter(v => !isNaN(v));

        switch (agg) {
            case 'count':
                aggValue = Array.isArray(data) ? data.length : 1;
                break;
            case 'sum':
                aggValue = numericValues.reduce((a, b) => a + b, 0);
                break;
            case 'avg':
                aggValue = numericValues.length > 0 ? numericValues.reduce((a, b) => a + b, 0) / numericValues.length : 0;
                break;
            case 'max':
                aggValue = numericValues.length > 0 ? Math.max(...numericValues) : 0;
                break;
            case 'min':
                aggValue = numericValues.length > 0 ? Math.min(...numericValues) : 0;
                break;
            case 'p90':
                aggValue = this._percentile(numericValues, 90);
                break;
            case 'p95':
                aggValue = this._percentile(numericValues, 95);
                break;
            case 'exists':
                aggValue = data !== undefined && data !== null;
                break;
            default:
                logger.warn(`[RuleEvaluator] Unknown aggregation: ${agg}`);
                return false;
        }

        evidence[`agg_${agg}_${metric}`] = { value: aggValue, dataCount: numericValues.length };

        // Compare if operator provided
        if (op && rhs !== undefined) {
            return this._compare(aggValue, op, rhs);
        }

        return aggValue;
    }

    /**
     * Special check for Haldia-first rule
     */
    _checkHaldiaFirst(context, evidence) {
        const planSnapshot = context.planSnapshot;
        if (!planSnapshot?.vesselCalls) {
            evidence.haldiaFirst = { error: 'No vessel calls found' };
            return false;
        }

        for (const vesselCall of planSnapshot.vesselCalls) {
            if (!vesselCall.calls) continue;

            for (const call of vesselCall.calls) {
                if (call.portCode === 'HALDIA' && call.callOrder === 1) {
                    evidence.haldiaFirst = {
                        matched: true,
                        vesselId: vesselCall.vesselId,
                        portCode: call.portCode,
                        callOrder: call.callOrder
                    };
                    return true;
                }
            }
        }

        evidence.haldiaFirst = { matched: false };
        return false;
    }

    /**
     * Evaluate comparison expression
     */
    async _evaluateComparison(node, context, evidence, now) {
        let lhs = node.lhs;
        let rhs = node.rhs;

        // Resolve nested expressions
        if (typeof lhs === 'object' && lhs.expr) {
            lhs = await this._evaluateMathExpr(lhs.expr, context, evidence);
        } else if (typeof lhs === 'string') {
            lhs = this._resolveValue(lhs, context);
        }

        if (typeof rhs === 'object' && rhs.expr) {
            rhs = await this._evaluateMathExpr(rhs.expr, context, evidence);
        } else if (typeof rhs === 'string' && !['true', 'false'].includes(rhs)) {
            const resolved = this._resolveValue(rhs, context);
            if (resolved !== undefined) rhs = resolved;
        }

        const result = this._compare(lhs, node.op, rhs);
        evidence[`compare_${JSON.stringify(node.lhs)}`] = { lhs, op: node.op, rhs, result };
        return result;
    }

    /**
     * Evaluate math expression
     */
    async _evaluateMathExpr(expr, context, evidence) {
        if (expr.agg) {
            return this._evaluateAggregation(expr, context, evidence, new Date());
        }

        let lhs = typeof expr.lhs === 'string' ? this._resolveValue(expr.lhs, context) : expr.lhs;
        let rhs = typeof expr.rhs === 'string' ? this._resolveValue(expr.rhs, context) : expr.rhs;

        if (typeof lhs === 'object' && lhs.expr) {
            lhs = await this._evaluateMathExpr(lhs.expr, context, evidence);
        }
        if (typeof rhs === 'object' && rhs.expr) {
            rhs = await this._evaluateMathExpr(rhs.expr, context, evidence);
        }

        lhs = parseFloat(lhs) || 0;
        rhs = parseFloat(rhs) || 0;

        switch (expr.op) {
            case '+': return lhs + rhs;
            case '-': return lhs - rhs;
            case '*': return lhs * rhs;
            case '/': return rhs !== 0 ? lhs / rhs : 0;
            case '%': return rhs !== 0 ? lhs % rhs : 0;
            default: return lhs;
        }
    }

    /**
     * Compare two values
     */
    _compare(lhs, op, rhs) {
        // Handle null/undefined
        if (lhs === null || lhs === undefined) lhs = 0;
        if (rhs === null || rhs === undefined) rhs = 0;

        // Convert to numbers if both look numeric
        const lhsNum = parseFloat(lhs);
        const rhsNum = parseFloat(rhs);
        const useNumeric = !isNaN(lhsNum) && !isNaN(rhsNum);

        if (useNumeric) {
            lhs = lhsNum;
            rhs = rhsNum;
        }

        switch (op) {
            case '==': return lhs == rhs;
            case '!=': return lhs != rhs;
            case '>': return lhs > rhs;
            case '<': return lhs < rhs;
            case '>=': return lhs >= rhs;
            case '<=': return lhs <= rhs;
            default: return false;
        }
    }

    /**
     * Resolve a dotted path value from context
     */
    _resolveValue(path, context) {
        if (typeof path !== 'string') return path;

        // Handle array notation like "vesselCalls[].calls"
        const cleanPath = path.replace(/\[\]/g, '');
        const parts = cleanPath.split('.');
        let value = context;

        for (const part of parts) {
            if (value === null || value === undefined) return undefined;

            // Handle array access like "calls[0]"
            const arrayMatch = part.match(/^(\w+)\[(\d+)\]$/);
            if (arrayMatch) {
                value = value[arrayMatch[1]];
                if (Array.isArray(value)) {
                    value = value[parseInt(arrayMatch[2])];
                }
            } else {
                value = value[part];
            }
        }

        return value;
    }

    /**
     * Calculate percentile
     */
    _percentile(values, p) {
        if (values.length === 0) return 0;
        const sorted = [...values].sort((a, b) => a - b);
        const index = Math.ceil((p / 100) * sorted.length) - 1;
        return sorted[Math.max(0, index)];
    }

    /**
     * Validate DSL expression syntax
     */
    validateExpression(expression) {
        const errors = [];

        try {
            this._validateNode(expression, errors, '');
        } catch (error) {
            errors.push(`Validation error: ${error.message}`);
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    _validateNode(node, errors, path) {
        if (!node || typeof node !== 'object') {
            if (typeof node !== 'string' && typeof node !== 'number' && typeof node !== 'boolean') {
                errors.push(`Invalid node at ${path}: expected object, string, number, or boolean`);
            }
            return;
        }

        // Check boolean operators
        if (node.and) {
            if (!Array.isArray(node.and)) {
                errors.push(`${path}.and must be an array`);
            } else {
                node.and.forEach((n, i) => this._validateNode(n, errors, `${path}.and[${i}]`));
            }
            return;
        }

        if (node.or) {
            if (!Array.isArray(node.or)) {
                errors.push(`${path}.or must be an array`);
            } else {
                node.or.forEach((n, i) => this._validateNode(n, errors, `${path}.or[${i}]`));
            }
            return;
        }

        if (node.not) {
            this._validateNode(node.not, errors, `${path}.not`);
            return;
        }

        // Check comparison
        if (node.op) {
            if (!COMPARISON_OPERATORS.includes(node.op) && !MATH_OPERATORS.includes(node.op)) {
                errors.push(`${path}.op: unknown operator "${node.op}"`);
            }
        }

        // Check aggregation
        if (node.agg) {
            if (!AGGREGATION_FUNCTIONS.includes(node.agg)) {
                errors.push(`${path}.agg: unknown aggregation "${node.agg}"`);
            }
        }
    }
}

module.exports = new RuleEvaluator();
