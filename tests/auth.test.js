const request = require('supertest');
const { setupTestEnvironment, seedBaseFixtures, teardownTestEnvironment } = require('./setup');
const app = require('../app');

describe('Authentication & Authorization API', () => {
  let fixtures;

  beforeAll(async () => {
    await setupTestEnvironment();
    fixtures = await seedBaseFixtures();
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('POST /api/auth/register creates a customer account even if role=admin is sent and hides password_hash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      first_name: 'Carlos',
      last_name: 'Magno',
      email: 'carlos.magno@example.ph',
      password: 'Password123',
      phone: '+639171234000',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('customer');
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(res.body.data.token).toBeTruthy();
  });

  test('POST /api/auth/register prevents duplicate email registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      first_name: 'Duplicate',
      last_name: 'User',
      email: 'juan.test@example.ph',
      password: 'Password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/login returns JWT token for valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'juan.test@example.ph',
      password: 'CustomerPass123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.password_hash).toBeUndefined();
  });

  test('POST /api/auth/login rejects invalid credentials with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'juan.test@example.ph',
      password: 'WrongPassword123',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('Protected route rejects missing or malformed JWT token', async () => {
    const res = await request(app).get('/api/customers/profile');
    expect(res.status).toBe(401);

    const invalidRes = await request(app)
      .get('/api/customers/profile')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidRes.status).toBe(401);
  });

  test('Admin-only endpoints reject customer JWT with 403', async () => {
    const res = await request(app)
      .get('/api/analytics/star/total-sales')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });
});
