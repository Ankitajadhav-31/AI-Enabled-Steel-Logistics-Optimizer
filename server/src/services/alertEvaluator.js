/**
 * Alert Evaluator
 * Evaluates alert rules against system state
 */

const AlertRule = require('../models/AlertRule');
const alertService = require('./alertService');

class AlertEvaluator {
    /**
     * Evaluate all active rules
     */
    async evaluateAllRules(context = {}) {
        const activeRules = await AlertRule.find({ enabled: true });
        const results = [];

        for (const rule of activeRules) {
            try {
                const result = await this.evaluateRule(rule, context);
                results.push(result);
            } catch (error) {
                console.error(`Error evaluating rule ${rule.ruleId}:`, error);
                results.push({
                    ruleId: rule.ruleId,
                    error: error.message,
                    evaluated: false
                });
            }
        }

        return results;
    }

    /**
     * Evaluate a single rule
     */
    async evaluateRule(rule, context) {
        const { ruleId, type, conditions, severity, title, message } = rule;

        // Get data based on rule type
        const data = await this.fetchDataForRule(type, context);

        // Evaluate conditions
        const triggered = this.evaluateConditions(conditions, data);

        if (triggered) {
            // Fire alert
            const alertResult = await alertService.fireAlert({
                type,
                severity,
                title: this.interpolateString(title, data),
                message: this.interpolateString(message, data),
                payload: data,
                resourceId: data.resourceId || 'SYSTEM',
                planId: data.planId || null,
                metadata: {
                    ruleId,
                    evaluatedAt: new Date(),
                    conditions
                }
            });

            return {
                ruleId,
                triggered: true,
                alert: alertResult.alert,
                isNew: alertResult.isNew
            };
        }

        return {
            ruleId,
            triggered: false
        };
    }

    /**
     * Fetch data for rule evaluation
     */
    async fetchDataForRule(type, context) {
        switch (type) {
            case 'PORT_CONGESTION':
                return await this.getPortCongestionData(context);

            case 'RAKE_CONGESTION':
                return await this.getRakeCongestionData(context);

            case 'PLANT_STOCK':
                return await this.getPlantStockData(context);

            case 'VESSEL_DELAY':
                return await this.getVesselDelayData(context);

            case 'DEMURRAGE':
                return await this.getDemurrageData(context);

            case 'PLAN_DEVIATION':
                return await this.getPlanDeviationData(context);

            default:
                return context;
        }
    }

    /**
     * Evaluate conditions against data
     */
    evaluateConditions(conditions, data) {
        return conditions.every(condition => {
            const { field, operator, value } = condition;
            const fieldValue = this.getNestedValue(data, field);

            switch (operator) {
                case 'gt':
                    return fieldValue > value;
                case 'gte':
                    return fieldValue >= value;
                case 'lt':
                    return fieldValue < value;
                case 'lte':
                    return fieldValue <= value;
                case 'eq':
                    return fieldValue === value;
                case 'ne':
                    return fieldValue !== value;
                case 'in':
                    return Array.isArray(value) && value.includes(fieldValue);
                case 'nin':
                    return Array.isArray(value) && !value.includes(fieldValue);
                case 'exists':
                    return value ? fieldValue !== undefined : fieldValue === undefined;
                default:
                    return false;
            }
        });
    }

    /**
     * Get nested value from object
     */
    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => current?.[key], obj);
    }

    /**
     * Interpolate string with data values
     */
    interpolateString(template, data) {
        return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (match, path) => {
            const value = this.getNestedValue(data, path);
            return value !== undefined ? value : match;
        });
    }

    /**
     * Data fetchers for different alert types
     */
    async getPortCongestionData(context) {
        // Mock implementation - replace with actual data fetching
        const Port = require('../models/Port');
        const ports = await Port.find({});

        return ports.map(port => ({
            resourceId: port.code,
            portCode: port.code,
            portName: port.name,
            vesselCount: port.currentVessels?.length || 0,
            capacity: port.capacity || 10,
            utilizationPct: ((port.currentVessels?.length || 0) / (port.capacity || 10)) * 100
        }));
    }

    async getRakeCongestionData(context) {
        // Mock implementation
        return {
            resourceId: 'RAKE_SYSTEM',
            availableRakes: context.availableRakes || 0,
            totalRakes: context.totalRakes || 100,
            utilizationPct: context.rakeUtilization || 0
        };
    }

    async getPlantStockData(context) {
        // Mock implementation
        const Plant = require('../models/Plant');
        const plants = await Plant.find({});

        return plants.map(plant => ({
            resourceId: plant.code,
            plantCode: plant.code,
            plantName: plant.name,
            currentStock: plant.currentStock || 0,
            minStock: plant.minStock || 0,
            maxStock: plant.maxStock || 100000,
            stockLevel: ((plant.currentStock || 0) / (plant.maxStock || 100000)) * 100
        }));
    }

    async getVesselDelayData(context) {
        // Mock implementation
        return {
            resourceId: context.vesselId || 'UNKNOWN',
            vesselId: context.vesselId,
            vesselName: context.vesselName,
            expectedArrival: context.expectedArrival,
            actualArrival: context.actualArrival,
            delayHours: context.delayHours || 0
        };
    }

    async getDemurrageData(context) {
        // Mock implementation
        return {
            resourceId: context.vesselId || 'UNKNOWN',
            vesselId: context.vesselId,
            demurrageCost: context.demurrageCost || 0,
            daysInPort: context.daysInPort || 0,
            allowedDays: context.allowedDays || 3
        };
    }

    async getPlanDeviationData(context) {
        // Mock implementation
        return {
            resourceId: context.planId || 'UNKNOWN',
            planId: context.planId,
            deviationPct: context.deviationPct || 0,
            metric: context.metric || 'cost'
        };
    }
}

module.exports = new AlertEvaluator();
