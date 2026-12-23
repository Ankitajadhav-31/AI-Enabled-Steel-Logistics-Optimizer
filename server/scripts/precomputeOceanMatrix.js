const mongoose = require('mongoose');
const Redis = require('redis');
const { oceanFreightEstimate } = require('../src/services/costService.ocean');
const RateOcean = require('../src/models/RateOcean');
const VesselCharter = require('../src/models/VesselCharter');
require('dotenv').config();

/**
 * Precompute Ocean Cost Matrix
 * 
 * This script precomputes ocean freight costs for common port pairs
 * and caches them in Redis for fast lookup by the optimizer.
 * 
 * Run this as a nightly cron job to keep the matrix fresh.
 * 
 * Usage:
 *   node scripts/precomputeOceanMatrix.js
 * 
 * Environment Variables:
 *   MONGODB_URI - MongoDB connection string
 *   REDIS_URL - Redis connection string (default: redis://localhost:6379)
 */

// Configuration
const CACHE_TTL = 24 * 60 * 60; // 24 hours in seconds
const STANDARD_CARGO_SIZE = 100000; // Standard cargo size for per-ton calculation
const VESSEL_TYPES = ['CAPE', 'PANAMAX'];

// Redis client
let redisClient;

/**
 * Initialize Redis connection
 */
async function initRedis() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

    redisClient = Redis.createClient({
        url: redisUrl,
        socket: {
            reconnectStrategy: (retries) => {
                if (retries > 10) {
                    console.error('Redis connection failed after 10 retries');
                    return new Error('Redis connection failed');
                }
                return retries * 100;
            }
        }
    });

    redisClient.on('error', (err) => console.error('Redis Client Error:', err));
    redisClient.on('connect', () => console.log('✓ Connected to Redis'));

    await redisClient.connect();
}

/**
 * Get all unique port pairs from RateOcean
 */
async function getPortPairs() {
    const rates = await RateOcean.find({ isActive: true })
        .select('loadPortCode toPortCode')
        .lean();

    const pairs = rates.map(r => ({
        loadPort: r.loadPortCode,
        dischargePort: r.toPortCode
    }));

    // Remove duplicates
    const uniquePairs = Array.from(
        new Set(pairs.map(p => JSON.stringify(p)))
    ).map(p => JSON.parse(p));

    return uniquePairs;
}

/**
 * Precompute cost for a single port pair and vessel type
 */
async function precomputeCost(loadPort, dischargePort, vesselType) {
    try {
        const result = await oceanFreightEstimate({
            loadPortCode: loadPort,
            dischargePortCode: dischargePort,
            tons: STANDARD_CARGO_SIZE,
            vesselType,
            useDate: new Date()
        });

        return {
            success: true,
            costPerTonUsd: result.breakdown.totalUsdPerTon || 0,
            costPerTonInr: result.breakdown.totalInrPerTon || 0,
            distanceNm: result.breakdown.totalDistanceNm || 0,
            steamingDays: result.breakdown.steamingDays || 0,
            breakdown: {
                baseFreightPerTon: result.breakdown.baseFreightUsdPerTon || 0,
                bunkerPerTon: result.breakdown.bunkerUsdPerTon || 0,
                charterPerTon: result.breakdown.charterUsdPerTon || 0
            },
            warnings: result.warnings,
            computedAt: new Date().toISOString()
        };
    } catch (error) {
        console.error(`Error computing ${loadPort} → ${dischargePort} (${vesselType}):`, error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * Store cost in Redis
 */
async function storeCostInRedis(loadPort, dischargePort, vesselType, costData) {
    const key = `ocean:cost:${loadPort}:${dischargePort}:${vesselType}`;
    await redisClient.setEx(key, CACHE_TTL, JSON.stringify(costData));
}

/**
 * Main precompute function
 */
async function precomputeOceanMatrix() {
    console.log('🌊 Ocean Freight Cost Matrix Precomputation');
    console.log('═══════════════════════════════════════════\n');

    try {
        // Connect to MongoDB
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics';
        await mongoose.connect(mongoUri);
        console.log('✓ Connected to MongoDB');

        // Connect to Redis
        await initRedis();

        // Get all port pairs
        console.log('\n📊 Fetching port pairs...');
        const portPairs = await getPortPairs();
        console.log(`✓ Found ${portPairs.length} unique port pairs`);

        // Get vessel types
        const vesselCharters = await VesselCharter.find({ isActive: true })
            .select('vesselType')
            .lean();
        const vesselTypes = [...new Set(vesselCharters.map(v => v.vesselType))];
        console.log(`✓ Found ${vesselTypes.length} vessel types: ${vesselTypes.join(', ')}`);

        // Calculate total computations
        const totalComputations = portPairs.length * vesselTypes.length;
        console.log(`\n🔄 Computing ${totalComputations} cost combinations...\n`);

        let successCount = 0;
        let failCount = 0;
        const startTime = Date.now();

        // Precompute costs for all combinations
        for (let i = 0; i < portPairs.length; i++) {
            const pair = portPairs[i];

            for (const vesselType of vesselTypes) {
                const costData = await precomputeCost(
                    pair.loadPort,
                    pair.dischargePort,
                    vesselType
                );

                if (costData.success) {
                    await storeCostInRedis(
                        pair.loadPort,
                        pair.dischargePort,
                        vesselType,
                        costData
                    );
                    successCount++;

                    // Progress indicator
                    if ((successCount + failCount) % 10 === 0) {
                        const progress = ((successCount + failCount) / totalComputations * 100).toFixed(1);
                        process.stdout.write(`\rProgress: ${progress}% (${successCount} success, ${failCount} failed)`);
                    }
                } else {
                    failCount++;
                }
            }
        }

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);

        console.log('\n\n✅ Precomputation Complete!');
        console.log('═══════════════════════════════════════════');
        console.log(`Total Computations: ${totalComputations}`);
        console.log(`Successful: ${successCount}`);
        console.log(`Failed: ${failCount}`);
        console.log(`Duration: ${duration}s`);
        console.log(`Cache TTL: ${CACHE_TTL / 3600} hours`);
        console.log('═══════════════════════════════════════════\n');

        // Sample retrieval test
        if (portPairs.length > 0 && vesselTypes.length > 0) {
            const testPair = portPairs[0];
            const testVessel = vesselTypes[0];
            const testKey = `ocean:cost:${testPair.loadPort}:${testPair.dischargePort}:${testVessel}`;
            const testData = await redisClient.get(testKey);

            if (testData) {
                const parsed = JSON.parse(testData);
                console.log('🧪 Sample Cache Entry:');
                console.log(`   Route: ${testPair.loadPort} → ${testPair.dischargePort}`);
                console.log(`   Vessel: ${testVessel}`);
                console.log(`   Cost/Ton: $${parsed.costPerTonUsd?.toFixed(2)} USD`);
                console.log(`   Distance: ${parsed.distanceNm} NM\n`);
            }
        }

        // Cleanup
        await redisClient.quit();
        await mongoose.disconnect();

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Precomputation Error:', error);

        if (redisClient) {
            await redisClient.quit();
        }
        if (mongoose.connection.readyState === 1) {
            await mongoose.disconnect();
        }

        process.exit(1);
    }
}

/**
 * Helper function to retrieve precomputed cost from Redis
 * Use this in your optimizer
 */
async function getPrecomputedCost(loadPort, dischargePort, vesselType) {
    const key = `ocean:cost:${loadPort}:${dischargePort}:${vesselType}`;
    const data = await redisClient.get(key);

    if (data) {
        return JSON.parse(data);
    }

    return null;
}

// Run if called directly
if (require.main === module) {
    precomputeOceanMatrix();
}

module.exports = {
    precomputeOceanMatrix,
    getPrecomputedCost
};
