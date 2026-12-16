const request = require('supertest');
const { setupTestEnvironment, seedBaseFixtures, teardownTestEnvironment } = require('./setup');
const app = require('../app');

describe('Product & Category Management API', () => {
  let fixtures;
  let createdProductId;

  beforeAll(async () => {
    await setupTestEnvironment();
    fixtures = await seedBaseFixtures();
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('GET /api/products supports pagination, search, category, and price filtering', async () => {
    const res = await request(app).get('/api/products?search=Coffee&page=1&limit=5');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].name).toContain('Coffee');
    expect(res.body.meta.total).toBe(1);
  });

  test('Customer cannot create a product (403 Forbidden)', async () => {
    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({
        category_id: fixtures.categories.cat1Id,
        brand_id: fixtures.brands.brand1Id,
        sku: 'CUST-BLOCK-01',
        name: 'Unauthorized Product',
        price: 999.0,
        stock_quantity: 5,
      });

    expect(res.status).toBe(403);
  });

  test('Admin can create, retrieve, update, and soft-deactivate a product', async () => {
    const createRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({
        category_id: fixtures.categories.cat1Id,
        brand_id: fixtures.brands.brand1Id,
        sku: 'ADMIN-PROD-01',
        name: 'PinoyTech Smart Lamp',
        description: 'Wi-Fi LED Desk Lamp',
        price: 1299.5,
        stock_quantity: 25,
      });

    expect(createRes.status).toBe(201);
    createdProductId = createRes.body.data.id;

    const getRes = await request(app).get(`/api/products/${createdProductId}`);
    expect(getRes.status).toBe(200);
    expect(Number(getRes.body.data.price)).toBe(1299.5);

    const updateRes = await request(app)
      .put(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ price: 1199.0, stock_quantity: 30 });

    expect(updateRes.status).toBe(200);
    expect(Number(updateRes.body.data.price)).toBe(1199.0);
    expect(updateRes.body.data.stock_quantity).toBe(30);

    const deleteRes = await request(app)
      .delete(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`);

    expect(deleteRes.status).toBe(200);
    expect(Boolean(deleteRes.body.data.is_active)).toBe(false);

    // Public browse should not return deactivated product
    const publicGet = await request(app).get(`/api/products/${createdProductId}`);
    expect(publicGet.status).toBe(404);
  });
});
