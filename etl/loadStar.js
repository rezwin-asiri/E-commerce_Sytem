const { starPool, withTransaction } = require('../config/database');

const upsertDate = async (conn, d) => {
  await conn.query(
    `INSERT INTO dim_date (
       date_key, full_date, day_of_month, day_name, month_number, month_name, quarter, year_number, is_weekend
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       day_name = VALUES(day_name),
       month_name = VALUES(month_name),
       is_weekend = VALUES(is_weekend)`,
    [
      d.date_key,
      d.full_date,
      d.day_of_month,
      d.day_name,
      d.month_number,
      d.month_name,
      d.quarter,
      d.year_number,
      d.is_weekend,
    ]
  );
  return d.date_key;
};

const upsertProduct = async (conn, p) => {
  await conn.query(
    `INSERT INTO dim_product (
       source_product_id, sku, product_name, category_name, brand_name, current_price
     ) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       sku = VALUES(sku),
       product_name = VALUES(product_name),
       category_name = VALUES(category_name),
       brand_name = VALUES(brand_name),
       current_price = VALUES(current_price)`,
    [
      p.source_product_id,
      p.sku,
      p.product_name,
      p.category_name,
      p.brand_name,
      p.current_price,
    ]
  );
  const [rows] = await conn.query(
    'SELECT product_key FROM dim_product WHERE source_product_id = ? LIMIT 1',
    [p.source_product_id]
  );
  return rows[0].product_key;
};

const upsertCustomer = async (conn, c) => {
  await conn.query(
    `INSERT INTO dim_customer (source_user_id, full_name, email)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       full_name = VALUES(full_name),
       email = VALUES(email)`,
    [c.source_user_id, c.full_name, c.email]
  );
  const [rows] = await conn.query(
    'SELECT customer_key FROM dim_customer WHERE source_user_id = ? LIMIT 1',
    [c.source_user_id]
  );
  return rows[0].customer_key;
};

const upsertLocation = async (conn, l) => {
  await conn.query(
    `INSERT INTO dim_location (city, province, region)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       city = VALUES(city)`,
    [l.city, l.province, l.region]
  );
  const [rows] = await conn.query(
    'SELECT location_key FROM dim_location WHERE city = ? AND province = ? AND region = ? LIMIT 1',
    [l.city, l.province, l.region]
  );
  return rows[0].location_key;
};

const upsertPayment = async (conn, pay) => {
  await conn.query(
    `INSERT INTO dim_payment (payment_method, payment_category)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE
       payment_category = VALUES(payment_category)`,
    [pay.payment_method, pay.payment_category]
  );
  const [rows] = await conn.query(
    'SELECT payment_key FROM dim_payment WHERE payment_method = ? LIMIT 1',
    [pay.payment_method]
  );
  return rows[0].payment_key;
};

const loadStarWarehouse = async (records = []) => {
  return withTransaction(starPool, async (conn) => {
    const activeIds = records.map((r) => r.source_order_item_id);

    // Reconcile fact records that are no longer eligible for reporting
    let reconciledDeleted = 0;
    if (activeIds.length === 0) {
      const [delResult] = await conn.query('DELETE FROM fact_sales');
      reconciledDeleted = delResult.affectedRows;
    } else {
      const placeholders = activeIds.map(() => '?').join(', ');
      const [delResult] = await conn.query(
        `DELETE FROM fact_sales WHERE source_order_item_id NOT IN (${placeholders})`,
        activeIds
      );
      reconciledDeleted = delResult.affectedRows;
    }

    const [existingRows] = await conn.query(
      'SELECT source_order_item_id FROM fact_sales'
    );
    const existingIds = new Set(existingRows.map((r) => Number(r.source_order_item_id)));

    const dateCache = new Map();
    const productCache = new Map();
    const customerCache = new Map();
    const locationCache = new Map();
    const paymentCache = new Map();

    let inserted = 0;
    let updated = 0;
    let unchanged = 0;

    for (const rec of records) {
      let dateKey = dateCache.get(rec.date.date_key);
      if (!dateKey) {
        dateKey = await upsertDate(conn, rec.date);
        dateCache.set(rec.date.date_key, dateKey);
      }

      let productKey = productCache.get(rec.product.source_product_id);
      if (!productKey) {
        productKey = await upsertProduct(conn, rec.product);
        productCache.set(rec.product.source_product_id, productKey);
      }

      let customerKey = customerCache.get(rec.customer.source_user_id);
      if (!customerKey) {
        customerKey = await upsertCustomer(conn, rec.customer);
        customerCache.set(rec.customer.source_user_id, customerKey);
      }

      const locHash = `${rec.location.city}|${rec.location.province}|${rec.location.region}`;
      let locationKey = locationCache.get(locHash);
      if (!locationKey) {
        locationKey = await upsertLocation(conn, rec.location);
        locationCache.set(locHash, locationKey);
      }

      let paymentKey = paymentCache.get(rec.payment.payment_method);
      if (!paymentKey) {
        paymentKey = await upsertPayment(conn, rec.payment);
        paymentCache.set(rec.payment.payment_method, paymentKey);
      }

      const existedBefore = existingIds.has(rec.source_order_item_id);

      const [factResult] = await conn.query(
        `INSERT INTO fact_sales (
           source_order_item_id,
           date_key,
           product_key,
           customer_key,
           location_key,
           payment_key,
           quantity,
           unit_price,
           discount_amount,
           total_sales
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           date_key = VALUES(date_key),
           product_key = VALUES(product_key),
           customer_key = VALUES(customer_key),
           location_key = VALUES(location_key),
           payment_key = VALUES(payment_key),
           quantity = VALUES(quantity),
           unit_price = VALUES(unit_price),
           discount_amount = VALUES(discount_amount),
           total_sales = VALUES(total_sales)`,
        [
          rec.source_order_item_id,
          dateKey,
          productKey,
          customerKey,
          locationKey,
          paymentKey,
          rec.measures.quantity,
          rec.measures.unit_price,
          rec.measures.discount_amount,
          rec.measures.total_sales,
        ]
      );

      if (!existedBefore) {
        inserted += 1;
        existingIds.add(rec.source_order_item_id);
      } else if (factResult.affectedRows === 2) {
        updated += 1;
      } else {
        unchanged += 1;
      }
    }

    return {
      schema: 'star',
      inserted,
      updated,
      unchanged,
      reconciledDeleted,
    };
  });
};

module.exports = {
  loadStarWarehouse,
};
