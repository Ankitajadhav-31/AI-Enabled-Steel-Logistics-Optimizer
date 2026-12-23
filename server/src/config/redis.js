/**
 * Redis Configuration
 */

const redis = require('redis');

// Create Redis client
const client = redis.createClient({
    socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379
    },
    password: process.env.REDIS_PASSWORD || undefined,
    database: process.env.REDIS_DB || 0
});

let redisConnected = false;
let redisErrorLogged = false;

// Connect to Redis
client.connect().catch((err) => {
    if (!redisErrorLogged) {
        console.warn('⚠️ Redis not available (optional service). Plan lifecycle will use DB-only locking.');
        redisErrorLogged = true;
    }
});

client.on('connect', () => {
    console.log('✅ Redis connected');
    redisConnected = true;
});

client.on('error', (err) => {
    if (!redisErrorLogged) {
        console.warn('⚠️ Redis not available (optional service). Plan lifecycle will use DB-only locking.');
        redisErrorLogged = true;
    }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    await client.quit();
});

// Wrapper to handle Redis being unavailable
const safeRedis = {
    async set(key, value, options) {
        try {
            if (!client.isOpen) return null;
            if (options && options.EX) {
                return await client.set(key, value, { EX: options.EX });
            }
            return await client.set(key, value);
        } catch (err) {
            // Silently fail - Redis is optional
            return null;
        }
    },

    async get(key) {
        try {
            if (!client.isOpen) return null;
            return await client.get(key);
        } catch (err) {
            // Silently fail - Redis is optional
            return null;
        }
    },

    async del(key) {
        try {
            if (!client.isOpen) return null;
            return await client.del(key);
        } catch (err) {
            // Silently fail - Redis is optional
            return null;
        }
    },

    isAvailable() {
        return client.isOpen && redisConnected;
    }
};

module.exports = safeRedis;
