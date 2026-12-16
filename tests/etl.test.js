const request = require('supertest');
const { setupTestEnvironment, seedBaseFixtures, teardownTestEnvironment } = require('./setup');
const { transformSalesRecords } = require('../etl/transform');
const { runEtl } = require('../etl/index');
const app = require('../app');

describe('ETL Transform Unit Tests', () => {
  test('transformSalesRecords validates, deduplicates, normalizes locations, and computes exact decimal totals', () => {
    const result = transformSalesRecords([
      {
        source_order_item_id: 101,
        source_product_id: 1,
        source_user_id: 1,
        quantity: 2,
        unit_price: '1499.50',
        discount_amount: '99.00',
        placed_at: '2026-03-15T10:00:00Z',
        shipping_city: 'Bongao',
        shipping_province: 'tawi tawi',
        shipping_region: 'barmm',
        payment_method: 'GCash',
      },
      {
        source_order_item_id: 101,
        source_product_id: 1,
        source_user_id: 1,
        quantity: 2,
        unit_price: '1499.50',
        placed_at: '2026-03-15T10:00:00Z',
      },
      {
        source_order_item_id: -5,
        source_product_id: 1,
        source_user_id: 1,
        quantity: 1,
        unit_price: '100.00',
      },
    ]);

    expect(result.stats.extractedCount).toBe(3);
    expect(result.stats.transformedCount).toBe(1);
    expect(result.stats.duplicatesRemoved).toBe(1);
    expect(result.stats.rejectedCount).toBe(1);
    expect(result.records[0].location.province).toBe('Tawi-Tawi');
    expect(result.records[0].measures.total_sales).toBe('2900.00');
  });
});

describe('ETL Pipeline Execution & Idempotency', () => {
  let fixtures;
  let completedOrderId;
  let completedPaymentId;

  beforeAll(async () => {
    await setupTestEnvironment();
    fixtures = await seedBaseFixtures();

    // Create Order 1 -> completed & paid
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod1Id, quantity: 2 });

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ address_id: fixtures.customer1.addressId });
    completedOrderId = orderRes.body.data.id;

    const payRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ order_id: completedOrderId, payment_method: 'GCash' });
    completedPaymentId = payRes.body.data.id;

    await request(app)
      .patch(`/api/payments/${completedPaymentId}/status`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ payment_status: 'paid' });

    await request(app)
      .patch(`/api/orders/${completedOrderId}/status`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ status: 'processing' });
    await request(app)
      .patch(`/api/orders/${completedOrderId}/status`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ status: 'shipped' });
    await request(app)
      .patch(`/api/orders/${completedOrderId}/status`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ status: 'completed' });

    // Create Order 2 -> pending (should NOT be extracted into warehouses)
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer2.token}`)
      .send({ product_id: fixtures.products.prod2Id, quantity: 3 });

    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${fixtures.customer2.token}`)
      .send({ address_id: fixtures.customer2.addressId });
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('ETL loads Star and Snowflake warehouses identically and remains idempotent across reruns', async () => {
    const firstRun = await runEtl();
    expect(firstRun.extracted).toBe(1);
    expect(firstRun.star.inserted).toBe(1);
    expect(firstRun.snowflake.inserted).toBe(1);
    expect(firstRun.verification.matched).toBe(true);
    expect(firstRun.verification.star.total_sales).toBe(3000);

    // Second run must not insert duplicate fact rows
    const secondRun = await runEtl();
    expect(secondRun.star.inserted).toBe(0);
    expect(secondRun.snowflake.inserted).toBe(0);
    expect(secondRun.verification.matched).toBe(true);
    expect(secondRun.verification.star.fact_row_count).toBe(1);
    expect(secondRun.verification.snowflake.fact_row_count).toBe(1);
  });

  test('ETL reconciles refunded payments by removing ineligible fact rows', async () => {
    await request(app)
      .patch(`/api/payments/${completedPaymentId}/status`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ payment_status: 'refunded' });

    const reconcileRun = await runEtl();
    expect(reconcileRun.extracted).toBe(0);
    expect(reconcileRun.star.reconciledDeleted).toBe(1);
    expect(reconcileRun.snowflake.reconciledDeleted).toBe(1);
    expect(reconcileRun.verification.matched).toBe(true);
    expect(reconcileRun.verification.star.fact_row_count).toBe(0);
  });
});
