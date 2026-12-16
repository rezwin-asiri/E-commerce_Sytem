const { operationalPool, withTransaction } = require('../config/database');

const findAddressesByUserId = async (userId) => {
  const [rows] = await operationalPool.query(
    `SELECT id, user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default, created_at, updated_at
     FROM addresses
     WHERE user_id = ?
     ORDER BY is_default DESC, id DESC`,
    [userId]
  );
  return rows;
};

const findAddressById = async (id) => {
  const [rows] = await operationalPool.query(
    `SELECT id, user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default, created_at, updated_at
     FROM addresses
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
};

const findAddressByIdAndUserId = async (id, userId) => {
  const [rows] = await operationalPool.query(
    `SELECT id, user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default, created_at, updated_at
     FROM addresses
     WHERE id = ? AND user_id = ?
     LIMIT 1`,
    [id, userId]
  );
  return rows[0] || null;
};

const createAddress = async (userId, data) => {
  return withTransaction(operationalPool, async (conn) => {
    if (data.is_default) {
      await conn.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [userId]);
    }

    const [result] = await conn.query(
      `INSERT INTO addresses (user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        data.recipient_name,
        data.phone,
        data.street_address,
        data.barangay || null,
        data.city,
        data.province,
        data.region,
        data.postal_code,
        data.is_default ? 1 : 0,
      ]
    );

    const [rows] = await conn.query(
      `SELECT id, user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default, created_at, updated_at
       FROM addresses WHERE id = ? LIMIT 1`,
      [result.insertId]
    );
    return rows[0];
  });
};

const updateAddress = async (id, userId, data) => {
  return withTransaction(operationalPool, async (conn) => {
    if (data.is_default) {
      await conn.query('UPDATE addresses SET is_default = 0 WHERE user_id = ? AND id <> ?', [userId, id]);
    }

    const fields = [];
    const params = [];
    const allowed = [
      'recipient_name',
      'phone',
      'street_address',
      'barangay',
      'city',
      'province',
      'region',
      'postal_code',
    ];

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = ?`);
        params.push(key === 'barangay' ? (data[key] || null) : data[key]);
      }
    }

    if (data.is_default !== undefined) {
      fields.push('is_default = ?');
      params.push(data.is_default ? 1 : 0);
    }

    if (fields.length > 0) {
      params.push(id, userId);
      await conn.query(
        `UPDATE addresses SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
        params
      );
    }

    const [rows] = await conn.query(
      `SELECT id, user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default, created_at, updated_at
       FROM addresses WHERE id = ? AND user_id = ? LIMIT 1`,
      [id, userId]
    );
    return rows[0] || null;
  });
};

const deleteAddress = async (id, userId) => {
  const [result] = await operationalPool.query(
    'DELETE FROM addresses WHERE id = ? AND user_id = ?',
    [id, userId]
  );
  return result.affectedRows > 0;
};

module.exports = {
  findAddressesByUserId,
  findAddressById,
  findAddressByIdAndUserId,
  createAddress,
  updateAddress,
  deleteAddress,
};
