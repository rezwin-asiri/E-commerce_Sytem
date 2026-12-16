const { operationalPool } = require('../config/database');

const BASE_SELECT = `
  SELECT
    p.id,
    p.category_id,
    p.brand_id,
    p.sku,
    p.name,
    p.description,
    p.price,
    p.stock_quantity,
    p.is_active,
    p.created_at,
    p.updated_at,
    c.name AS category_name,
    b.name AS brand_name
  FROM products p
  INNER JOIN categories c ON p.category_id = c.id
  INNER JOIN brands b ON p.brand_id = b.id
`;

const findAll = async ({
  search = null,
  categoryId = null,
  brandId = null,
  minPrice = null,
  maxPrice = null,
  page = 1,
  limit = 10,
  includeInactive = false,
} = {}) => {
  const conditions = [];
  const params = [];

  if (!includeInactive) {
    conditions.push('p.is_active = 1');
    conditions.push('c.is_active = 1');
  }

  if (search) {
    conditions.push('(p.name LIKE ? OR p.description LIKE ? OR p.sku LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  if (categoryId !== null && categoryId !== undefined) {
    conditions.push('p.category_id = ?');
    params.push(Number(categoryId));
  }

  if (brandId !== null && brandId !== undefined) {
    conditions.push('p.brand_id = ?');
    params.push(Number(brandId));
  }

  if (minPrice !== null && minPrice !== undefined) {
    conditions.push('p.price >= ?');
    params.push(Number(minPrice));
  }

  if (maxPrice !== null && maxPrice !== undefined) {
    conditions.push('p.price <= ?');
    params.push(Number(maxPrice));
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
  const offset = (safePage - 1) * safeLimit;

  const [countRows] = await operationalPool.query(
    `SELECT COUNT(*) AS total
     FROM products p
     INNER JOIN categories c ON p.category_id = c.id
     INNER JOIN brands b ON p.brand_id = b.id
     ${whereSql}`,
    params
  );

  const total = Number(countRows[0].total || 0);

  const [rows] = await operationalPool.query(
    `${BASE_SELECT}
     ${whereSql}
     ORDER BY p.id DESC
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

const findById = async (id, { includeInactive = false } = {}) => {
  const activeClause = includeInactive ? '' : 'AND p.is_active = 1';
  const [rows] = await operationalPool.query(
    `${BASE_SELECT}
     WHERE p.id = ? ${activeClause}
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
};

const findByIdForUpdate = async (connection, id) => {
  const [rows] = await connection.query(
    `SELECT
       p.id,
       p.category_id,
       p.brand_id,
       p.sku,
       p.name,
       p.price,
       p.stock_quantity,
       p.is_active,
       c.name AS category_name,
       b.name AS brand_name
     FROM products p
     INNER JOIN categories c ON p.category_id = c.id
     INNER JOIN brands b ON p.brand_id = b.id
     WHERE p.id = ?
     FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
};

const findBySku = async (sku) => {
  const [rows] = await operationalPool.query(
    'SELECT id, sku FROM products WHERE sku = ? LIMIT 1',
    [sku]
  );
  return rows[0] || null;
};

const create = async ({ category_id, brand_id, sku, name, description = null, price, stock_quantity, is_active = true }) => {
  const [result] = await operationalPool.query(
    `INSERT INTO products (category_id, brand_id, sku, name, description, price, stock_quantity, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      category_id,
      brand_id,
      sku,
      name,
      description || null,
      Number(price).toFixed(2),
      Number(stock_quantity),
      is_active ? 1 : 0,
    ]
  );
  return findById(result.insertId, { includeInactive: true });
};

const update = async (id, data) => {
  const fields = [];
  const params = [];

  if (data.category_id !== undefined) {
    fields.push('category_id = ?');
    params.push(Number(data.category_id));
  }
  if (data.brand_id !== undefined) {
    fields.push('brand_id = ?');
    params.push(Number(data.brand_id));
  }
  if (data.sku !== undefined) {
    fields.push('sku = ?');
    params.push(data.sku);
  }
  if (data.name !== undefined) {
    fields.push('name = ?');
    params.push(data.name);
  }
  if (data.description !== undefined) {
    fields.push('description = ?');
    params.push(data.description || null);
  }
  if (data.price !== undefined) {
    fields.push('price = ?');
    params.push(Number(data.price).toFixed(2));
  }
  if (data.stock_quantity !== undefined) {
    fields.push('stock_quantity = ?');
    params.push(Number(data.stock_quantity));
  }
  if (data.is_active !== undefined) {
    fields.push('is_active = ?');
    params.push(data.is_active ? 1 : 0);
  }

  if (fields.length > 0) {
    params.push(id);
    await operationalPool.query(
      `UPDATE products SET ${fields.join(', ')} WHERE id = ?`,
      params
    );
  }

  return findById(id, { includeInactive: true });
};

const softDelete = async (id) => {
  const [result] = await operationalPool.query(
    'UPDATE products SET is_active = 0 WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
};

const decrementStock = async (connection, productId, quantity) => {
  const [result] = await connection.query(
    `UPDATE products
     SET stock_quantity = stock_quantity - ?
     WHERE id = ? AND stock_quantity >= ?`,
    [quantity, productId, quantity]
  );
  return result.affectedRows > 0;
};

const incrementStock = async (connection, productId, quantity) => {
  const [result] = await connection.query(
    `UPDATE products
     SET stock_quantity = stock_quantity + ?
     WHERE id = ?`,
    [quantity, productId]
  );
  return result.affectedRows > 0;
};

module.exports = {
  findAll,
  findById,
  findByIdForUpdate,
  findBySku,
  create,
  update,
  softDelete,
  decrementStock,
  incrementStock,
};
