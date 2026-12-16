const { operationalPool } = require('../config/database');

const createPayment = async (connection, data) => {
  const [result] = await connection.query(
    `INSERT INTO payments (
       order_id,
       user_id,
       payment_reference,
       payment_method,
       payment_status,
       amount,
       is_simulated,
       paid_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.order_id,
      data.user_id,
      data.payment_reference,
      data.payment_method,
      data.payment_status || 'pending',
      data.amount,
      1,
      data.paid_at || null,
    ]
  );
  const [rows] = await connection.query('SELECT * FROM payments WHERE id = ? LIMIT 1', [result.insertId]);
  return rows[0];
};

const findById = async (id, connection = operationalPool) => {
  const [rows] = await connection.query(
    'SELECT * FROM payments WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
};

const findByIdForUpdate = async (connection, id) => {
  const [rows] = await connection.query(
    'SELECT * FROM payments WHERE id = ? FOR UPDATE',
    [id]
  );
  return rows[0] || null;
};

const findByOrderId = async (orderId, connection = operationalPool) => {
  const [rows] = await connection.query(
    'SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC, id DESC',
    [orderId]
  );
  return rows;
};

const findActiveOrPaidByOrderIdForUpdate = async (connection, orderId) => {
  const [rows] = await connection.query(
    `SELECT * FROM payments
     WHERE order_id = ? AND payment_status IN ('pending', 'paid')
     FOR UPDATE`,
    [orderId]
  );
  return rows[0] || null;
};

const updatePaymentStatus = async (connection, id, status, paidAt = null) => {
  await connection.query(
    'UPDATE payments SET payment_status = ?, paid_at = ? WHERE id = ?',
    [status, paidAt, id]
  );
  return findById(id, connection);
};

module.exports = {
  createPayment,
  findById,
  findByIdForUpdate,
  findByOrderId,
  findActiveOrPaidByOrderIdForUpdate,
  updatePaymentStatus,
};
