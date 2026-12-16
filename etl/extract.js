const { operationalPool } = require('../config/database');

const extractCompletedSales = async () => {
  const [rows] = await operationalPool.query(
    `SELECT
       oi.id AS source_order_item_id,
       o.id AS order_id,
       o.order_reference,
       o.placed_at,
       o.status AS order_status,
       o.shipping_city,
       o.shipping_province,
       o.shipping_region,
       u.id AS source_user_id,
       u.first_name,
       u.last_name,
       u.email,
       p.id AS source_product_id,
       p.sku,
       p.price AS current_price,
       oi.product_name_snapshot,
       oi.category_name_snapshot,
       oi.brand_name_snapshot,
       oi.quantity,
       oi.unit_price,
       oi.discount_amount,
       oi.line_total,
       pay.payment_method,
       pay.payment_status,
       pay.paid_at
     FROM order_items oi
     INNER JOIN orders o ON oi.order_id = o.id
     INNER JOIN users u ON o.user_id = u.id
     INNER JOIN products p ON oi.product_id = p.id
     INNER JOIN payments pay ON pay.order_id = o.id
     WHERE o.status = 'completed'
       AND pay.payment_status = 'paid'
     ORDER BY oi.id ASC`
  );

  return rows;
};

module.exports = {
  extractCompletedSales,
};
