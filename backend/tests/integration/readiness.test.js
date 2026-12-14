process.env.NODE_ENV = 'test';
process.env.REDIS_ENABLED = 'true';

const request = require('supertest');
const mongoose = require('mongoose');

jest.mock('../../config/redis', () => ({
  ...jest.requireActual('../../config/redis'),
  getRedisClient: jest.fn()
}));

const { cacheStore, getRedisClient } = require('../../config/redis');
const app = require('../../app');

describe('Readiness endpoint', () => {
  let originalReadyState;
  let mongoReadyState;

  beforeAll(() => {
    originalReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => mongoReadyState
    });
  });

  afterAll(() => {
    if (originalReadyState) {
      Object.defineProperty(mongoose.connection, 'readyState', originalReadyState);
    } else {
      delete mongoose.connection.readyState;
    }
  });

  beforeEach(() => {
    mongoReadyState = 1;
    getRedisClient.mockReturnValue({
      isReady: true,
      ping: jest.fn().mockResolvedValue('PONG')
    });
  });

  test('returns ready when MongoDB and Redis are available', async () => {
    const response = await request(app).get('/api/ready').expect(200);

    expect(response.body).toEqual({
      success: true,
      status: 'ready',
      checks: { database: true, redis: true }
    });
  });

  test('returns not ready when MongoDB is disconnected', async () => {
    mongoReadyState = 0;

    const response = await request(app).get('/api/ready').expect(503);

    expect(response.body.checks.database).toBe(false);
  });

  test('returns not ready when Redis is unavailable', async () => {
    getRedisClient.mockReturnValue({
      isReady: false,
      ping: jest.fn()
    });

    const response = await request(app).get('/api/ready').expect(503);

    expect(response.body.checks.redis).toBe(false);
  });

  test('does not silently fall back to process memory when required Redis is down', async () => {
    getRedisClient.mockReturnValue(null);

    await expect(cacheStore.isBlacklisted('test-token')).rejects.toThrow(
      'Redis is required but unavailable'
    );
  });
});
