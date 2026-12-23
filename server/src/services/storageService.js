/**
 * Storage Cost & Stock Aging Service
 * 
 * Handles storage cost calculations, stock aging, FIFO/LIFO allocation,
 * and overflow penalty computations for port stock management.
 */

const StockLot = require('../models/StockLot');
const PortStorageRate = require('../models/PortStorageRate');
const StoragePenaltyRule = require('../models/StoragePenaltyRule');
const StockAgingSnapshot = require('../models/StockAgingSnapshot');
const DispatchAllocation = require('../models/DispatchAllocation');
const mongoose = require('mongoose');

// In-memory cache for storage calculations (TTL: 60 seconds)
const cache = new Map();
const CACHE_TTL = 60 * 1000;

/**
 * Calculate storage cost for a port as of a specific date
 * 
 * Formula:
 * - For each lot: daysStored = floor((asOfDate - arrivalAtPort) / 24h)
 * - If daysStored <= freeStorageDays: storageCost = 0
 * - Else: storageDaysCharged = daysStored - freeStorageDays
 * - storageCost = storageDaysCharged * storagePerTonPerDayInr * availableTons
 * 
 * @param {Object} params
 * @param {string} params.portCode - Port code
 * @param {Date} params.asOfDate - Date to calculate storage as of
 * @param {boolean} params.considerFreeDays - Whether to apply free days
 * @returns {Promise<Object>} Storage cost breakdown
 */
async function calculateStorageCost({ portCode, asOfDate = new Date(), considerFreeDays = true }) {
    const cacheKey = `storage_${portCode}_${asOfDate.toISOString()}_${considerFreeDays}`;
    const cached = cache.get(cacheKey);

    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        return { ...cached.data, cached: true };
    }

    try {
        // Get storage rate for port
        const storageRate = await PortStorageRate.getActiveRate(portCode, asOfDate);
        if (!storageRate) {
            throw new Error(`No storage rate found for port ${portCode}`);
        }

        // Get all available and allocated lots
        const lots = await StockLot.find({
            portCode: portCode.toUpperCase(),
            status: { $in: ['AVAILABLE', 'ALLOCATED'] },
            arrivalAtPort: { $lte: asOfDate }
        }).sort({ arrivalAtPort: 1 });

        const lotBreakdown = [];
        let totalStorageCostInr = 0;
        let totalTons = 0;
        let totalAvailableTons = 0;

        // Calculate storage cost per lot
        for (const lot of lots) {
            const availableTons = lot.tons - lot.usedTons;
            if (availableTons <= 0) continue;

            const ageDays = Math.floor((asOfDate - lot.arrivalAtPort) / (1000 * 60 * 60 * 24));
            const freeDays = considerFreeDays ? storageRate.freeStorageDays : 0;
            const chargeableDays = Math.max(0, ageDays - freeDays);
            const storageCost = chargeableDays * storageRate.storagePerTonPerDayInr * availableTons;

            lotBreakdown.push({
                lotId: lot.lotId,
                tons: lot.tons,
                availableTons,
                usedTons: lot.usedTons,
                arrivalDate: lot.arrivalAtPort,
                ageDays,
                freeDays,
                chargeableDays,
                storageCostInr: Math.ceil(storageCost), // Round up
                costPerTon: chargeableDays > 0 ? Math.ceil(storageCost / availableTons) : 0,
                qualityGrade: lot.qualityGrade,
                ageBucket: lot.getAgeBucket(asOfDate)
            });

            totalStorageCostInr += storageCost;
            totalTons += lot.tons;
            totalAvailableTons += availableTons;
        }

        // Calculate overflow penalties
        const overflowPenalty = await applyOverflowPenalties({
            portCode,
            asOfDate,
            totalTons: totalAvailableTons,
            baseStorageCost: totalStorageCostInr
        });

        // Calculate age buckets
        const ageBuckets = {
            '<7': 0,
            '7-14': 0,
            '15-30': 0,
            '>30': 0
        };

        lotBreakdown.forEach(lot => {
            ageBuckets[lot.ageBucket] += lot.availableTons;
        });

        const result = {
            success: true,
            portCode: portCode.toUpperCase(),
            asOfDate: asOfDate.toISOString(),
            storageRate: {
                storagePerTonPerDayInr: storageRate.storagePerTonPerDayInr,
                freeStorageDays: storageRate.freeStorageDays,
                capacityTons: storageRate.capacityTons,
                overflowPenaltyPerTonPerDayInr: storageRate.overflowPenaltyPerTonPerDayInr
            },
            summary: {
                totalLots: lots.length,
                totalTons,
                totalAvailableTons,
                utilizationPercent: (totalAvailableTons / storageRate.capacityTons * 100).toFixed(2),
                baseStorageCostInr: Math.ceil(totalStorageCostInr),
                overflowPenaltyInr: Math.ceil(overflowPenalty.totalPenalty),
                totalCostInr: Math.ceil(totalStorageCostInr + overflowPenalty.totalPenalty),
                averageAgeDays: lots.length > 0
                    ? Math.round(lotBreakdown.reduce((sum, l) => sum + l.ageDays * l.availableTons, 0) / totalAvailableTons)
                    : 0
            },
            ageBuckets,
            lotBreakdown,
            overflowPenalty: overflowPenalty.details,
            warnings: []
        };

        // Add warnings
        if (totalAvailableTons > storageRate.capacityTons) {
            result.warnings.push(`Stock exceeds capacity by ${(totalAvailableTons - storageRate.capacityTons).toFixed(0)} tons`);
        }

        if (ageBuckets['>30'] > 0) {
            result.warnings.push(`${ageBuckets['>30'].toFixed(0)} tons of stock is over 30 days old`);
        }

        // Cache result
        cache.set(cacheKey, { data: result, timestamp: Date.now() });

        return result;

    } catch (error) {
        console.error('Storage cost calculation error:', error);
        throw error;
    }
}

/**
 * Get aged stock lots with age buckets
 * @param {string} portCode - Port code
 * @param {Date} asOfDate - Date to calculate age as of
 * @returns {Promise<Array>} Array of lots with age information
 */
async function ageStockLots(portCode, asOfDate = new Date()) {
    try {
        const lots = await StockLot.find({
            portCode: portCode.toUpperCase(),
            status: { $in: ['AVAILABLE', 'ALLOCATED'] },
            arrivalAtPort: { $lte: asOfDate }
        }).sort({ arrivalAtPort: 1 });

        return lots.map(lot => ({
            lotId: lot.lotId,
            portCode: lot.portCode,
            tons: lot.tons,
            availableTons: lot.tons - lot.usedTons,
            usedTons: lot.usedTons,
            arrivalDate: lot.arrivalAtPort,
            ageDays: lot.getAgeDays(asOfDate),
            ageBucket: lot.getAgeBucket(asOfDate),
            qualityGrade: lot.qualityGrade,
            supplier: lot.supplier,
            vesselId: lot.vesselId,
            status: lot.status
        }));

    } catch (error) {
        console.error('Age stock lots error:', error);
        throw error;
    }
}

/**
 * Allocate tons using FIFO or LIFO strategy
 * 
 * @param {string} portCode - Port code
 * @param {number} requiredTons - Tons to allocate
 * @param {Object} options - Allocation options
 * @param {string} options.mode - 'FIFO' or 'LIFO'
 * @param {string} options.preferQuality - Preferred quality grade
 * @param {boolean} options.allowPartial - Allow partial allocation
 * @param {number} options.preferFreshDays - Prefer stock under X days old
 * @returns {Promise<Object>} Allocation result
 */
async function allocateTonsFIFO(portCode, requiredTons, options = {}) {
    const {
        mode = 'FIFO',
        preferQuality = null,
        allowPartial = true,
        preferFreshDays = null
    } = options;

    try {
        // Get available lots
        const lots = mode === 'LIFO'
            ? await StockLot.getAvailableLotsLIFO(portCode, { qualityGrade: preferQuality })
            : await StockLot.getAvailableLotsFIFO(portCode, { qualityGrade: preferQuality });

        // Filter by freshness if specified
        let filteredLots = lots;
        if (preferFreshDays) {
            const now = new Date();
            filteredLots = lots.filter(lot => lot.getAgeDays(now) <= preferFreshDays);
        }

        const allocation = [];
        let remainingTons = requiredTons;
        let totalAllocated = 0;

        for (const lot of filteredLots) {
            if (remainingTons <= 0) break;

            const availableTons = lot.tons - lot.usedTons;
            if (availableTons <= 0) continue;

            const tonsToTake = Math.min(availableTons, remainingTons);

            allocation.push({
                lotId: lot.lotId,
                tonsTaken: tonsToTake,
                availableTons,
                qualityGrade: lot.qualityGrade,
                arrivalDate: lot.arrivalAtPort,
                ageDays: lot.getAgeDays(),
                ageBucket: lot.getAgeBucket()
            });

            totalAllocated += tonsToTake;
            remainingTons -= tonsToTake;
        }

        const shortfall = requiredTons - totalAllocated;
        const success = shortfall === 0 || (allowPartial && totalAllocated > 0);

        return {
            success,
            portCode: portCode.toUpperCase(),
            requiredTons,
            allocatedTons: totalAllocated,
            shortfall,
            allocation,
            mode,
            warnings: shortfall > 0 ? [`Shortfall of ${shortfall} tons`] : []
        };

    } catch (error) {
        console.error('Allocation error:', error);
        throw error;
    }
}

/**
 * Apply overflow penalties when stock exceeds capacity
 * @param {Object} params
 * @returns {Promise<Object>} Penalty details
 */
async function applyOverflowPenalties({ portCode, asOfDate, totalTons, baseStorageCost }) {
    try {
        const storageRate = await PortStorageRate.getActiveRate(portCode, asOfDate);
        if (!storageRate) {
            return { totalPenalty: 0, details: [] };
        }

        // Get active penalty rules
        const rules = await StoragePenaltyRule.getActiveRules(portCode, asOfDate);

        let totalPenalty = 0;
        const details = [];

        // Apply penalty rules based on thresholds
        for (const rule of rules) {
            if (totalTons > rule.thresholdTons) {
                const applicableOverflow = totalTons - rule.thresholdTons;
                const penalty = rule.calculatePenalty(applicableOverflow, 1, baseStorageCost);

                totalPenalty += penalty;
                details.push({
                    ruleName: rule.name,
                    thresholdTons: rule.thresholdTons,
                    overflowTons: applicableOverflow,
                    penaltyType: rule.penaltyType,
                    penaltyValue: rule.value,
                    penaltyInr: Math.ceil(penalty)
                });
            }
        }

        // Add base overflow penalty from storage rate (only if exceeding capacity)
        const overflowTons = Math.max(0, totalTons - storageRate.capacityTons);
        if (overflowTons > 0 && storageRate.overflowPenaltyPerTonPerDayInr > 0) {
            const baseOverflowPenalty = overflowTons * storageRate.overflowPenaltyPerTonPerDayInr;
            totalPenalty += baseOverflowPenalty;

            details.push({
                ruleName: 'Base Overflow Penalty',
                thresholdTons: storageRate.capacityTons,
                overflowTons,
                penaltyType: 'PER_TON_DAY',
                penaltyValue: storageRate.overflowPenaltyPerTonPerDayInr,
                penaltyInr: Math.ceil(baseOverflowPenalty)
            });
        }

        return { totalPenalty, details };

    } catch (error) {
        console.error('Overflow penalty calculation error:', error);
        return { totalPenalty: 0, details: [], error: error.message };
    }
}

/**
 * Consume tons from allocated lots (with transaction support)
 * @param {Object} allocationData - Allocation data
 * @returns {Promise<Object>} Consumption result
 */
async function consumeFromLots(allocationData) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { portCode, allocation, planId, createdBy, dispatchDate, destination } = allocationData;

        const updates = [];
        let totalConsumed = 0;

        // Update each lot
        for (const item of allocation) {
            const lot = await StockLot.findOne({ lotId: item.lotId }).session(session);

            if (!lot) {
                throw new Error(`Lot ${item.lotId} not found`);
            }

            const availableTons = lot.tons - lot.usedTons;
            if (availableTons < item.tonsTaken) {
                throw new Error(`Insufficient stock in lot ${item.lotId}. Available: ${availableTons}, Required: ${item.tonsTaken}`);
            }

            lot.usedTons += item.tonsTaken;

            // Update status if fully consumed
            if (lot.usedTons >= lot.tons) {
                lot.status = 'DISPATCHED';
            } else {
                lot.status = 'ALLOCATED';
            }

            await lot.save({ session });

            updates.push({
                lotId: lot.lotId,
                previousUsedTons: lot.usedTons - item.tonsTaken,
                newUsedTons: lot.usedTons,
                consumed: item.tonsTaken
            });

            totalConsumed += item.tonsTaken;
        }

        // Create dispatch allocation record
        const dispatchAllocation = new DispatchAllocation({
            planId,
            portCode: portCode.toUpperCase(),
            allocationLines: allocation.map(a => ({
                lotId: a.lotId,
                assignedTons: a.tonsTaken,
                qualityGrade: a.qualityGrade,
                arrivalDate: a.arrivalDate,
                ageDaysAtAllocation: a.ageDays
            })),
            totalTons: totalConsumed,
            allocationMode: allocationData.mode || 'FIFO',
            status: 'CONFIRMED',
            dispatchDate,
            destination,
            createdBy,
            confirmedBy: createdBy,
            confirmedAt: new Date()
        });

        await dispatchAllocation.save({ session });

        await session.commitTransaction();

        return {
            success: true,
            totalConsumed,
            updates,
            dispatchAllocationId: dispatchAllocation._id
        };

    } catch (error) {
        await session.abortTransaction();
        console.error('Consume from lots error:', error);
        throw error;
    } finally {
        session.endSession();
    }
}

/**
 * Create stock aging snapshot
 * @param {string} portCode - Port code
 * @param {Date} asOfDate - Snapshot date
 * @returns {Promise<Object>} Created snapshot
 */
async function createAgingSnapshot(portCode, asOfDate = new Date()) {
    try {
        const agedLots = await ageStockLots(portCode, asOfDate);

        const ageBuckets = {
            '<7': 0,
            '7-14': 0,
            '15-30': 0,
            '>30': 0
        };

        const qualityBreakdown = {};
        let totalTons = 0;
        let totalAvailableTons = 0;
        let weightedAgeSum = 0;
        let oldestLotDays = 0;

        agedLots.forEach(lot => {
            ageBuckets[lot.ageBucket] += lot.availableTons;
            totalTons += lot.tons;
            totalAvailableTons += lot.availableTons;
            weightedAgeSum += lot.ageDays * lot.availableTons;
            oldestLotDays = Math.max(oldestLotDays, lot.ageDays);

            if (lot.qualityGrade) {
                qualityBreakdown[lot.qualityGrade] = (qualityBreakdown[lot.qualityGrade] || 0) + lot.availableTons;
            }
        });

        const snapshot = new StockAgingSnapshot({
            portCode: portCode.toUpperCase(),
            date: asOfDate,
            totalTons,
            availableTons: totalAvailableTons,
            ageBuckets,
            lotCount: agedLots.length,
            averageAgeDays: totalAvailableTons > 0 ? Math.round(weightedAgeSum / totalAvailableTons) : 0,
            oldestLotDays,
            qualityBreakdown,
            generatedBy: 'API'
        });

        await snapshot.save();
        return snapshot;

    } catch (error) {
        console.error('Create aging snapshot error:', error);
        throw error;
    }
}

/**
 * Clear cache
 */
function clearCache() {
    cache.clear();
}

module.exports = {
    calculateStorageCost,
    ageStockLots,
    allocateTonsFIFO,
    applyOverflowPenalties,
    consumeFromLots,
    createAgingSnapshot,
    clearCache
};
