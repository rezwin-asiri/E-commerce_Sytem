const { operationalPool } = require('../config/database');

const getOrCreateCart = async (userId, connection = operationalPool) => {
  await connection.query(
    'INSERT IGNORE INTO carts (user_id) VALUES (?)',
    [userId]
  );
  const [rows] = await connection.query(
    'SELECT id, user_id, created_at, updated_at FROM carts WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows[0];
};

const findCartItems = async (cartId, connection = operationalPool) => {
  const [rows] = await connection.query(
    `SELECT
       ci.id,
       ci.cart_id,
       ci.product_id,
       ci.quantity,
       ci.created_at,
       ci.updated_at,
       p.sku,
       p.name AS product_name,
       p.price AS unit_price,
       p.stock_quantity,
       p.is_active,
       c.name AS category_name,
       b.name AS brand_name
     FROM cart_items ci
     INNER JOIN products p ON ci.product_id = p.id
     INNER JOIN categories c ON p.category_id = c.id
     INNER JOIN brands b ON p.brand_id = b.id
     WHERE ci.cart_id = ?
     ORDER BY ci.id ASC`,
    [cartId]
  );
  return rows;
};

const findCartItemById = async (itemId, cartId, connection = operationalPool) => {
  const [rows] = await connection.query(
    `SELECT id, cart_id, product_id, quantity, created_at, updated_at
     FROM cart_items
     WHERE id = ? AND cart_id = ?
     LIMIT 1`,
    [itemId, cartId]
  );
  return rows[0] || null;
};

const findCartItemByProduct = async (cartId, productId, connection = operationalPool) => {
  const [rows] = await connection.query(
    `SELECT id, cart_id, product_id, quantity, created_at, updated_at
     FROM cart_items
     WHERE cart_id = ? AND product_id = ?
     LIMIT 1`,
    [cartId, productId]
  );
  return rows[0] || null;
};

const insertCartItem = async (cartId, productId, quantity, connection = operationalPool) => {
  const [result] = await connection.query(
    'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
    [cartId, productId, quantity]
  );
  return findCartItemById(result.insertId, cartId, connection);
};

const updateCartItemQuantity = async (itemId, cartId, quantity, connection = operationalPool) => {
  await connection.query(
    'UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?',
    [quantity, itemId, cartId]
  );
  return findCartItemById(itemId, cartId, connection);
};

const removeCartItem = async (itemId, cartId, connection = operationalPool) => {
  const [result] = await connection.query(
    'DELETE FROM cart_items WHERE id = ? AND cart_id = ?',
    [itemId, cartId]
  );
  return result.affectedRows > 0;
};

const clearCart = async (cartId, connection = operationalPool) => {
  await connection.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
};

module.exports = {
  getOrCreateCart,
  findCartItems,
  findCartItemById,
  findCartItemByProduct,
  insertCartItem,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
};
