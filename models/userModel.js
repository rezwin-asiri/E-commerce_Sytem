const { operationalPool } = require('../config/database');

const SAFE_USER_COLUMNS = 'id, first_name, last_name, email, phone, role, is_active, created_at, updated_at';

const findById = async (id) => {
  const [rows] = await operationalPool.query(
    `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
};

const findByEmail = async (email) => {
  const [rows] = await operationalPool.query(
    `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`,
    [email]
  );
  return rows[0] || null;
};

const findByEmailWithPassword = async (email) => {
  const [rows] = await operationalPool.query(
    `SELECT ${SAFE_USER_COLUMNS}, password_hash FROM users WHERE email = ? LIMIT 1`,
    [email]
  );
  return rows[0] || null;
};

const create = async ({ first_name, last_name, email, password_hash, phone = null, role = 'customer' }) => {
  const [result] = await operationalPool.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, phone, role)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [first_name, last_name, email, password_hash, phone || null, role]
  );
  return findById(result.insertId);
};

const updateProfile = async (id, { first_name, last_name, phone }) => {
  const updates = [];
  const params = [];

  if (first_name !== undefined) {
    updates.push('first_name = ?');
    params.push(first_name);
  }
  if (last_name !== undefined) {
    updates.push('last_name = ?');
    params.push(last_name);
  }
  if (phone !== undefined) {
    updates.push('phone = ?');
    params.push(phone || null);
  }

  if (updates.length === 0) {
    return findById(id);
  }

  params.push(id);
  await operationalPool.query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
    params
  );

  return findById(id);
};

module.exports = {
  findById,
  findByEmail,
  findByEmailWithPassword,
  create,
  updateProfile,
};
