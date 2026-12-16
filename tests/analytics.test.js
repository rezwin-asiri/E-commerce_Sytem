const request = require('supertest');
const { setupTestEnvironment, seedBaseFixtures, teardownTestEnvironment } = require('./setup');
const { runEtl } = require('../etl/index');
const app = require('../app');

describe('Star Schema vs Snowflake Schema Analytics API', () => {
  let fixtures;

  const completePaidOrder = async ({ customer, productId, quantity, paymentMethod }) => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ product_id: productId, quantity });

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ address_id: customer.addressId });
    const orderId = orderRes.body.data.id;

    const payRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ order_id: orderId, payment_method: paymentMethod });

    await request(app)
      .patch(`/api/payments/${payRes.body.data.id}/status`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ payment_status: 'paid' });

    for (const status of ['processing', 'shipped', 'completed']) {
      await request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${fixtures.admin.token}`)
        .send({ status });
    }
  };

  beforeAll(async () => {
    await setupTestEnvironment();
    fixtures = await seedBaseFixtures();

    await completePaidOrder({
      customer: fixtures.customer1,
      productId: fixtures.products.prod1Id,
      quantity: 2,
      paymentMethod: 'GCash',
    });

    await completePaidOrder({
      customer: fixtures.customer2,
      productId: fixtures.products.prod2Id,
      quantity: 4,
      paymentMethod: 'Cash on Delivery',
    });

    await runEtl();
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('All Star and Snowflake endpoints return matching results and compare endpoint passes', async () => {
    const endpoints = [
      'total-sales',
      'monthly-sales',
      'top-products',
      'sales-by-category',
      'sales-by-location',
      'sales-by-payment',
      'customer-spending',
    ];

    for (const ep of endpoints) {
      const [starRes, snowRes] = await Promise.all([
        request(app)
          .get(`/api/analytics/star/${ep}`)
          .set('Authorization', `Bearer ${fixtures.admin.token}`),
        request(app)
          .get(`/api/analytics/snowflake/${ep}`)
          .set('Authorization', `Bearer ${fixtures.admin.token}`),
      ]);

      expect(starRes.status).toBe(200);
      expect(snowRes.status).toBe(200);
      expect(starRes.body.data).toEqual(snowRes.body.data);
    }

    const compareRes = await request(app)
      .get('/api/analytics/compare')
      .set('Authorization', `Bearer ${fixtures.admin.token}`);

    expect(compareRes.status).toBe(200);
    expect(compareRes.body.data.equivalent).toBe(true);
    expect(compareRes.body.data.summary_comparison.star.total_sales).toBe(5000);
    expect(compareRes.body.data.summary_comparison.snowflake.total_sales).toBe(5000);
  });

  test('Non-admin users are forbidden from analytics endpoints', async () => {
    const res = await request(app)
      .get('/api/analytics/compare')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`);
    expect(res.status).toBe(403);
  });
});
