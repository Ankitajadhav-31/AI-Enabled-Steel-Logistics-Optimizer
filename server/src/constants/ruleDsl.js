/**
 * Rule DSL Schema & Constants
 * Safe DSL for business rule expressions
 */

/**
 * DSL JSON Schema Reference
 * 
 * COMPARISON OPERATORS:
 * { "lhs": "metricName", "op": ">", "rhs": 5 }
 * Supported ops: ==, !=, >, <, >=, <=
 * 
 * BOOLEAN OPERATORS:
 * { "and": [ {...}, {...} ] }
 * { "or": [ {...}, {...} ] }
 * { "not": {...} }
 * 
 * AGGREGATION/WINDOW:
 * { "agg": "p90", "metric": "preBerthingHours", "windowHours": 24, "op": ">", "rhs": 48 }
 * Supported aggs: count, sum, avg, max, min, p90, p95, exists
 * 
 * FUNCTIONS:
 * { "in": { "lhs": "portCode", "rhs": ["HALDIA", "PARADIP"] } }
 * { "exists": { "lhs": "vesselId" } }
 * { "contains": { "lhs": "description", "rhs": "urgent" } }
 * 
 * NESTED EXPRESSIONS:
 * { "lhs": { "expr": { "lhs": "costBaseline", "op": "*", "rhs": 1.10 } }, "op": ">", "rhs": 1000000 }
 * 
 * SPECIAL OPERATORS:
 * { "agg": "exists_call", "metric": "planSnapshot", "op": "==", "rhs": "HALDIA_AS_FIRST" }
 */

const COMPARISON_OPERATORS = ['==', '!=', '>', '<', '>=', '<='];
const MATH_OPERATORS = ['+', '-', '*', '/', '%'];
const BOOLEAN_OPERATORS = ['and', 'or', 'not'];
const AGGREGATION_FUNCTIONS = ['count', 'sum', 'avg', 'max', 'min', 'p90', 'p95', 'exists', 'exists_call'];
const FUNCTION_OPERATORS = ['in', 'exists', 'contains', 'startsWith', 'endsWith', 'matches'];

const RULE_TYPES = [
    'SEQUENCE_RULE',
    'OPERATIONAL_LIMIT',
    'RESOURCE',
    'RAIL_RESTRICTION',
    'STORAGE',
    'APPROVAL_TRIGGER',
    'APPROVAL_POLICY',
    'COST_LIMIT',
    'QUALITY',
    'CUSTOM'
];

const RULE_SCOPES = ['GLOBAL', 'PLAN', 'PORT', 'VESSEL', 'PLANT', 'SCHEDULE'];

const SEVERITY_LEVELS = ['INFO', 'WARN', 'CRITICAL', 'BLOCKER'];

const ENFORCEMENT_TYPES = ['HARD', 'SOFT'];

// Available metrics for rules
const AVAILABLE_METRICS = {
    // Plan metrics
    'planSnapshot.vesselCalls': { type: 'array', description: 'Vessel calls in plan' },
    'planSnapshot.totalTons': { type: 'number', description: 'Total planned tons' },
    'costDeltaPercent': { type: 'number', description: 'Cost variance percentage' },
    'costDeltaInr': { type: 'number', description: 'Cost variance in INR' },
    'predictedEtaDriftHours': { type: 'object', description: 'Predicted ETA drift by vessel' },

    // Port metrics
    'portCode': { type: 'string', description: 'Port code' },
    'portMeta.nightLoadAllowed': { type: 'boolean', description: 'Night loading allowed' },
    'stockAgesAtPort': { type: 'object', description: 'Stock ages by port' },
    'portsMaster': { type: 'array', description: 'Port master data' },

    // Rail metrics
    'railAvailabilitySnapshot': { type: 'object', description: 'Rail availability by port' },
    'assignment.berthWindowStartHour': { type: 'number', description: 'Berth window start hour' },
    'assignment.berthWindowEndHour': { type: 'number', description: 'Berth window end hour' },

    // Vessel metrics
    'vesselId': { type: 'string', description: 'Vessel ID' },
    'callOrder': { type: 'number', description: 'Port call order' },

    // Time-series metrics (require aggregation)
    'preBerthingHours': { type: 'timeseries', description: 'Pre-berthing delay hours' },
    'demurrageHours': { type: 'timeseries', description: 'Demurrage hours' }
};

// Example rules for documentation
const EXAMPLE_RULES = {
    haldiaSecond: {
        name: 'Haldia must not be first call',
        expression: {
            and: [
                { exists: { lhs: 'planSnapshot.vesselCalls' } },
                { agg: 'exists_call', metric: 'planSnapshot', op: '==', rhs: 'HALDIA_AS_FIRST' }
            ]
        }
    },
    maxPortCalls: {
        name: 'Max port calls per vessel',
        expression: {
            lhs: { expr: { agg: 'count', metric: 'planSnapshot.vesselCalls[].calls' } },
            op: '>',
            rhs: 4
        }
    },
    autoApprove: {
        name: 'Auto-approve threshold',
        expression: {
            and: [
                { lhs: 'costDeltaPercent', op: '<=', rhs: 2 },
                { lhs: 'costDeltaInr', op: '<=', rhs: 50000 }
            ]
        }
    }
};

module.exports = {
    COMPARISON_OPERATORS,
    MATH_OPERATORS,
    BOOLEAN_OPERATORS,
    AGGREGATION_FUNCTIONS,
    FUNCTION_OPERATORS,
    RULE_TYPES,
    RULE_SCOPES,
    SEVERITY_LEVELS,
    ENFORCEMENT_TYPES,
    AVAILABLE_METRICS,
    EXAMPLE_RULES
};
