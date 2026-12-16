const { operationalPool } = require('../config/database');

const createOrder = async (connection, orderData) => {
  const [result] = await connection.query(
    `INSERT INTO orders (
       order_reference,
       user_id,
       address_id,
       shipping_recipient_name,
       shipping_phone,
       shipping_street,
       shipping_barangay,
       shipping_city,
       shipping_province,
       shipping_region,
       shipping_postal_code,
       status,
       subtotal_amount,
       discount_amount,
       total_amount
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      orderData.order_reference,
      orderData.user_id,
      orderData.address_id,
      orderData.shipping_recipient_name,
      orderData.shipping_phone,
      orderData.shipping_street,
      orderData.shipping_barangay || null,
      orderData.shipping_city,
      orderData.shipping_province,
      orderData.shipping_region,
      orderData.shipping_postal_code,
      orderData.status || 'pending',
      orderData.subtotal_amount,
      orderData.discount_amount || '0.00',
      orderData.total_amount,
    ]
  );

  const [rows] = await connection.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [result.insertId]);
  return rows[0];
};

const createOrderItems = async (connection, items) => {
  for (const item of items) {
    await connection.query(
      `INSERT INTO order_items (
         order_id,
         product_id,
         product_name_snapshot,
         category_name_snapshot,
         brand_name_snapshot,
         quantity,
         unit_price,
         discount_amount,
         line_total
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.order_id,
        item.product_id,
        item.product_name_snapshot,
        item.category_name_snapshot,
        item.brand_name_snapshot,
        item.quantity,
        item.unit_price,
        item.discount_amount || '0.00',
        item.line_total,
      ]
    );
  }
};

const findOrders = async ({ userId = null, status = null, page = 1, limit = 20 } = {}) => {
  const conditions = [];
  const params = [];

  if (userId !== null && userId !== undefined) {
    conditions.push('o.user_id = ?');
    params.push(userId);
  }
  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;

  const [countRows] = await operationalPool.query(
    `SELECT COUNT(*) AS total FROM orders o ${whereSql}`,
    params
  );
  const total = Number(countRows[0].total || 0);

  const [rows] = await operationalPool.query(
    `SELECT
       o.*,
       u.first_name,
       u.last_name,
       u.email
     FROM orders o
     INNER JOIN users u ON o.user_id = u.id
     ${whereSql}
     ORDER BY o.placed_at DESC, o.id DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  return {
    items: rows,
    meta: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit) || 1,
    },
  };
};

const findOrderById = async (orderId, connection = operationalPool) => {
  const [rows] = await connection.query(
    `SELECT
       o.*,
       u.first_name,
       u.last_name,
       u.email
     FROM orders o
     INNER JOIN users u ON o.user_id = u.id
     WHERE o.id = ?
     LIMIT 1`,
    [orderId]
  );
  return rows[0] || null;
};

const findOrderByIdForUpdate = async (connection, orderId) => {
  const [rows] = await connection.query(
    'SELECT * FROM orders WHERE id = ? FOR UPDATE',
    [orderId]
  );
  return rows[0] || null;
};

const findOrderItems = async (orderId, connection = operationalPool) => {
  const [rows] = await connection.query(
    `SELECT
       id,
       order_id,
       product_id,
       product_name_snapshot,
       category_name_snapshot,
       brand_name_snapshot,
       quantity,
       unit_price,
       discount_amount,
       line_total,
       created_at
     FROM order_items
     WHERE order_id = ?
     ORDER BY id ASC`,
    [orderId]
  );
  return rows;
};

const updateOrderStatus = async (connection, orderId, newStatus, { markStockRestored = false } = {}) => {
  if (markStockRestored) {
    await connection.query(
      'UPDATE orders SET status = ?, stock_restored = 1 WHERE id = ?',
      [newStatus, orderId]
    );
  } else {
    await connection.query(
      'UPDATE orders SET status = ? WHERE id = ?',
      [newStatus, orderId]
    );
  }
  return findOrderById(orderId, connection);
};

module.exports = {
  createOrder,
  createOrderItems,
  findOrders,
  findOrderById,
  findOrderByIdForUpdate,
  findOrderItems,
  updateOrderStatus,
};
