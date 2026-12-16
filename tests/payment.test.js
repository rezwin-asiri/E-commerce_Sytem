const request = require('supertest');
const { setupTestEnvironment, seedBaseFixtures, teardownTestEnvironment } = require('./setup');
const app = require('../app');

describe('Simulated Payment Management API', () => {
  let fixtures;
  let orderId;
  let paymentId;

  beforeAll(async () => {
    await setupTestEnvironment();
    fixtures = await seedBaseFixtures();

    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ product_id: fixtures.products.prod2Id, quantity: 2 });

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ address_id: fixtures.customer1.addressId });

    orderId = orderRes.body.data.id;
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  test('Customer creates simulated payment and duplicate payment is prevented', async () => {
    const payRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ order_id: orderId, payment_method: 'GCash' });

    expect(payRes.status).toBe(201);
    expect(payRes.body.data.payment_status).toBe('pending');
    expect(payRes.body.data.is_simulated).toBe(true);
    expect(Number(payRes.body.data.amount)).toBe(1000);
    paymentId = payRes.body.data.id;

    // Duplicate active payment must return 409
    const dupRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ order_id: orderId, payment_method: 'Bank Transfer' });

    expect(dupRes.status).toBe(409);
  });

  test('Unauthorized customer cannot view or create payment for another customer order', async () => {
    const viewRes = await request(app)
      .get(`/api/payments/${orderId}`)
      .set('Authorization', `Bearer ${fixtures.customer2.token}`);
    expect(viewRes.status).toBe(403);

    const createRes = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${fixtures.customer2.token}`)
      .send({ order_id: orderId, payment_method: 'Cash on Delivery' });
    expect(createRes.status).toBe(403);
  });

  test('Customer cannot mark payment as paid; Admin can authorize simulated settlement', async () => {
    const custAttempt = await request(app)
      .patch(`/api/payments/${paymentId}/status`)
      .set('Authorization', `Bearer ${fixtures.customer1.token}`)
      .send({ payment_status: 'paid' });
    expect(custAttempt.status).toBe(403);

    const adminAttempt = await request(app)
      .patch(`/api/payments/${paymentId}/status`)
      .set('Authorization', `Bearer ${fixtures.admin.token}`)
      .send({ payment_status: 'paid' });

    expect(adminAttempt.status).toBe(200);
    expect(adminAttempt.body.data.payment_status).toBe('paid');
    expect(adminAttempt.body.data.paid_at).toBeTruthy();
  });
});
