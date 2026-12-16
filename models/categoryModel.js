const { operationalPool } = require('../config/database');

const findAll = async ({ includeInactive = false } = {}) => {
  const whereClause = includeInactive ? '' : 'WHERE is_active = 1';
  const [rows] = await operationalPool.query(
    `SELECT id, name, slug, description, is_active, created_at, updated_at
     FROM categories
     ${whereClause}
     ORDER BY name ASC`
  );
  return rows;
};

const findById = async (id, { includeInactive = true } = {}) => {
  const activeFilter = includeInactive ? '' : 'AND is_active = 1';
  const [rows] = await operationalPool.query(
    `SELECT id, name, slug, description, is_active, created_at, updated_at
     FROM categories
     WHERE id = ? ${activeFilter}
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
};

const findByNameOrSlug = async (name, slug) => {
  const [rows] = await operationalPool.query(
    'SELECT id, name, slug FROM categories WHERE name = ? OR slug = ? LIMIT 1',
    [name, slug]
  );
  return rows[0] || null;
};

const create = async ({ name, slug, description = null, is_active = true }) => {
  const [result] = await operationalPool.query(
    `INSERT INTO categories (name, slug, description, is_active)
     VALUES (?, ?, ?, ?)`,
    [name, slug, description || null, is_active ? 1 : 0]
  );
  return findById(result.insertId);
};

const update = async (id, data) => {
  const fields = [];
  const params = [];

  if (data.name !== undefined) {
    fields.push('name = ?');
    params.push(data.name);
  }
  if (data.slug !== undefined) {
    fields.push('slug = ?');
    params.push(data.slug);
  }
  if (data.description !== undefined) {
    fields.push('description = ?');
    params.push(data.description || null);
  }
  if (data.is_active !== undefined) {
    fields.push('is_active = ?');
    params.push(data.is_active ? 1 : 0);
  }

  if (fields.length > 0) {
    params.push(id);
    await operationalPool.query(
      `UPDATE categories SET ${fields.join(', ')} WHERE id = ?`,
      params
    );
  }

  return findById(id);
};

const softDelete = async (id) => {
  const [result] = await operationalPool.query(
    'UPDATE categories SET is_active = 0 WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
};

const findBrandById = async (brandId) => {
  const [rows] = await operationalPool.query(
    'SELECT id, name, slug, is_active FROM brands WHERE id = ? LIMIT 1',
    [brandId]
  );
  return rows[0] || null;
};

const findAllBrands = async () => {
  const [rows] = await operationalPool.query(
    'SELECT id, name, slug, description, is_active FROM brands WHERE is_active = 1 ORDER BY name ASC'
  );
  return rows;
};

module.exports = {
  findAll,
  findById,
  findByNameOrSlug,
  create,
  update,
  softDelete,
  findBrandById,
  findAllBrands,
};
