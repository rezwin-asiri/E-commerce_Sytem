const request = require('supertest');
const { setupTestEnvironment, seedBaseFixtures, teardownTestEnvironment } = require('./setup');
const app = require('../app');

describe('Shopping Cart API', () => {
  let fixtures;

  beforeAll(async () => {
    await setupTestEnvironment();
    fixtures = await seedBaseFixtures();
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('Customer can add items, prevent duplicate rows, update quantity, and remove items', async () => {
    const add1 = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod1Id, quantity: 2 });

    expect(add1.status).toBe(201);
    expect(add1.body.data.items).toHaveLength(1);
    expect(add1.body.data.subtotal).toBe(3000);

    // Adding same product merges quantity without duplicating row
    const add2 = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod1Id, quantity: 1 });

    expect(add2.status).toBe(201);
    expect(add2.body.data.items).toHaveLength(1);
    expect(add2.body.data.items[0].quantity).toBe(3);
    expect(add2.body.data.total_amount).toBe(4500);

    const itemId = add2.body.data.items[0].id;

    // Update quantity
    const updateRes = await request(app)
      .put(`/api/cart/${itemId}`)
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ quantity: 2 });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.total_amount).toBe(3000);

    // Remove item
    const delRes = await request(app)
      .delete(`/api/cart/${itemId}`)
      .set('Authorization', `Bearer ${fixtures.customer1.token}`);

    expect(delRes.status).toBe(200);
    expect(delRes.body.data.items).toHaveLength(0);
    expect(delRes.body.data.total_amount).toBe(0);
  });

  test('Rejects adding quantity exceeding stock or invalid quantity', async () => {
    const overStock = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod1Id, quantity: 999 });

    expect(overStock.status).toBe(400);

    const invalidQty = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod1Id, quantity: 0 });

    expect(invalidQty.status).toBe(400);
  });
});
