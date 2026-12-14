const redis = require('redis');
const config = require('./index');

let redisClient = null;
let isConnected = false;

// Fallback in-memory store if Redis is disabled or unreachable
const memoryStore = new Map();
const isRedisRequired = () => config.redis?.enabled || config.env === 'production';

const connectRedis = async () => {
  if (!config.redis || (!config.redis.enabled && config.env !== 'production')) {
    console.log('ℹ️ Redis is disabled in configuration. Using in-memory fallback store.');
    return null;
  }

  if (redisClient?.isReady) return redisClient;

  try {
    redisClient = redis.createClient({
      url: config.redis.url || 'redis://localhost:6379',
      password: config.redis.password,
      socket: {
        connectTimeout: 3000,
        reconnectStrategy: (retries) => {
          if (retries > 3) {
            console.warn('⚠️ Redis reconnection attempts exceeded.');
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

    redisClient.on('ready', () => {
      console.log('✅ Connected to Redis successfully');
      isConnected = true;
    });

    await redisClient.connect();
    if (!redisClient.isReady) {
      throw new Error('Redis client did not become ready after connecting');
    }
    return redisClient;
  } catch (error) {
    const failedClient = redisClient;
    redisClient = null;
    isConnected = false;
    if (failedClient?.isOpen) {
      await failedClient.quit().catch((closeError) => {
        console.warn(`⚠️ Could not close failed Redis connection: ${closeError.message}`);
      });
    }
    if (isRedisRequired()) {
      throw new Error(`Redis is required but could not be connected: ${error.message}`, { cause: error });
    }
    console.warn(`⚠️ Could not connect to Redis (${error.message}). Continuing with in-memory store.`);
    return null;
  }
};

const getRedisClient = () => redisClient;
const closeRedis = async () => {
  const client = redisClient;
  redisClient = null;
  isConnected = false;
  if (client?.isOpen) await client.quit();
};

const assertRedisAvailable = () => {
  if (isRedisRequired() && (!isConnected || !redisClient?.isReady)) {
    throw new Error('Redis is required but unavailable');
  }
};

// High-level distributed cache/store helper that works whether Redis is connected or in-memory
const cacheStore = {
  async set(key, value, ttlSeconds) {
    const serialized = typeof value === 'object' ? JSON.stringify(value) : String(value);
    assertRedisAvailable();
    if (isConnected && redisClient) {
      try {
        if (ttlSeconds && ttlSeconds > 0) {
          await redisClient.set(key, serialized, { EX: Math.floor(ttlSeconds) });
        } else {
          await redisClient.set(key, serialized);
        }
        return true;
      } catch (err) {
        if (isRedisRequired()) throw err;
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
    assertRedisAvailable();
    if (isConnected && redisClient) {
      try {
        const val = await redisClient.get(key);
        if (val === null || val === undefined) return null;
        try { return JSON.parse(val); } catch { return val; }
      } catch (err) {
        if (isRedisRequired()) throw err;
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
    assertRedisAvailable();
    if (isConnected && redisClient) {
      try {
        await redisClient.del(key);
      } catch (err) {
        if (isRedisRequired()) throw err;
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
  closeRedis,
  cacheStore
};