const request = require('supertest');
const { setupTestEnvironment, seedBaseFixtures, teardownTestEnvironment } = require('./setup');
const { operationalPool } = require('../config/database');
const app = require('../app');

describe('Order Management & Inventory Transaction API', () => {
  let fixtures;

  beforeAll(async () => {
    await setupTestEnvironment();
    fixtures = await seedBaseFixtures();
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('Checkout creates order, deducts stock, clears cart, and enforces customer ownership', async () => {
    // Customer 1 adds 3 units of prod1 (initial stock: 10, price: 1500.00)
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod1Id, quantity: 3 });

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ address_id: fixtures.customer1.addressId });

    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.status).toBe('pending');
    expect(Number(orderRes.body.data.total_amount)).toBe(4500);
    expect(orderRes.body.data.shipping_city).toBe('Bongao');

    const orderId = orderRes.body.data.id;

    // Verify stock deducted from 10 -> 7
    const prodAfterCheckout = await request(app).get(`/api/products/${fixtures.products.prod1Id}`);
    expect(prodAfterCheckout.body.data.stock_quantity).toBe(7);

    // Verify cart cleared
    const cartAfter = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`);
    expect(cartAfter.body.data.items).toHaveLength(0);

    // Customer 2 cannot view Customer 1's order
    const unauthView = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${fixtures.customer2.token}`);
    expect(unauthView.status).toBe(403);

    // Customer 1 cancels eligible order -> stock restored from 7 -> 10
    const cancelRes = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${fixtures.customer1.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');

    const prodAfterCancel = await request(app).get(`/api/products/${fixtures.products.prod1Id}`);
    expect(prodAfterCancel.body.data.stock_quantity).toBe(10);

    // Repeated cancellation must be rejected and must NOT restore stock twice
    const repeatCancel = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${fixtures.customer1.token}`);
    expect(repeatCancel.status).toBe(400);

    const prodAfterRepeat = await request(app).get(`/api/products/${fixtures.products.prod1Id}`);
    expect(prodAfterRepeat.body.data.stock_quantity).toBe(10);
  });

  test('Rejects checkout when stock becomes insufficient before order placement', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod1Id, quantity: 4 });

    // Simulate concurrent depletion in database
    await operationalPool.query('UPDATE products SET stock_quantity = 2 WHERE id = ?', [
      fixtures.products.prod1Id,
    ]);

    const checkoutRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ address_id: fixtures.customer1.addressId });

    expect(checkoutRes.status).toBe(400);
    expect(checkoutRes.body.message).toMatch(/Insufficient stock/i);
  });
});
