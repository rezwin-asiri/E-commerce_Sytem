const request = require('supertest');
const { setupTestEnvironment, teardownTestEnvironment } = require('./setup');
const { testConnections, dbNames } = require('../config/database');
const app = require('../app');

describe('Database Connectivity & Health Check', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('uses isolated _test database names', () => {
    expect(dbNames.operational.endsWith('_test')).toBe(true);
    expect(dbNames.star.endsWith('_test')).toBe(true);
    expect(dbNames.snowflake.endsWith('_test')).toBe(true);
  });

  test('connects to operational, Star Schema, and Snowflake Schema MySQL pools', async () => {
    const results = await testConnections();
    expect(results).toHaveLength(3);
    results.forEach((db) => {
      expect(db.connected).toBe(true);
    });
  });

  test('GET /api/health returns 200 and healthy status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.databases).toHaveLength(3);
  });
});
