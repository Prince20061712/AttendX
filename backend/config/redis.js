const redis = require('redis');
const config = require('./index');

let redisClient = null;
let isConnected = false;

// Fallback in-memory store if Redis is disabled or unreachable
const memoryStore = new Map();

const connectRedis = async () => {
  // If explicitly disabled in config and not production, return fallback
  if (!config.redis || (!config.redis.enabled && process.env.NODE_ENV !== 'production')) {
    console.log('ℹ️ Redis is disabled in configuration. Using in-memory fallback store.');
    return null;
  }

  try {
    redisClient = redis.createClient({
      url: process.env.REDIS_URL || config.redis.url || 'redis://localhost:6379',
      socket: {
        connectTimeout: 3000,
        reconnectStrategy: (retries) => {
          if (retries > 3) {
            console.warn('⚠️ Redis reconnection attempts exceeded. Operating on in-memory store.');
            return false;
          }
          return Math.min(retries * 500, 2000);
        }
      }
    });

    redisClient.on('error', (err) => {
      console.warn('⚠️ Redis error:', err.message);
      isConnected = false;
    });

    redisClient.on('connect', () => {
      console.log('✅ Connected to Redis successfully');
      isConnected = true;
    });

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    console.warn(`⚠️ Could not connect to Redis (${error.message}). Continuing with in-memory store.`);
    redisClient = null;
    isConnected = false;
    return null;
  }
};

const getRedisClient = () => redisClient;

// High-level distributed cache/store helper that works whether Redis is connected or in-memory
const cacheStore = {
  async set(key, value, ttlSeconds) {
    const serialized = typeof value === 'object' ? JSON.stringify(value) : String(value);
    if (isConnected && redisClient) {
      try {
        if (ttlSeconds && ttlSeconds > 0) {
          await redisClient.set(key, serialized, { EX: Math.floor(ttlSeconds) });
        } else {
          await redisClient.set(key, serialized);
        }
        return true;
      } catch (err) {
        console.warn('Redis set error, falling back to memory:', err.message);
      }
    }
    // Memory store fallback
    memoryStore.set(key, {
      value: serialized,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null
    });
    return true;
  },

  async get(key) {
    if (isConnected && redisClient) {
      try {
        const val = await redisClient.get(key);
        if (val === null || val === undefined) return null;
        try { return JSON.parse(val); } catch { return val; }
      } catch (err) {
        console.warn('Redis get error, falling back to memory:', err.message);
      }
    }
    // Memory store fallback
    const entry = memoryStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      memoryStore.delete(key);
      return null;
    }
    try { return JSON.parse(entry.value); } catch { return entry.value; }
  },

  async del(key) {
    if (isConnected && redisClient) {
      try {
        await redisClient.del(key);
      } catch (err) {
        console.warn('Redis del error:', err.message);
      }
    }
    memoryStore.delete(key);
    return true;
  },

  async isBlacklisted(token) {
    const val = await this.get(`bl_${token}`);
    return !!val;
  },

  async blacklistToken(token, ttlSeconds = 86400) {
    return await this.set(`bl_${token}`, 'blacklisted', ttlSeconds);
  }
};

module.exports = {
  connectRedis,
  getRedisClient,
  cacheStore
};