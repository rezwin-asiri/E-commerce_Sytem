const { snowflakePool, withTransaction } = require('../config/database');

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

const upsertCategory = async (conn, categoryName) => {
  await conn.query(
    `INSERT INTO dim_category (category_name)
     VALUES (?)
     ON DUPLICATE KEY UPDATE category_name = VALUES(category_name)`,
    [categoryName]
  );
  const [rows] = await conn.query(
    'SELECT category_key FROM dim_category WHERE category_name = ? LIMIT 1',
    [categoryName]
  );
  return rows[0].category_key;
};

const upsertBrand = async (conn, brandName) => {
  await conn.query(
    `INSERT INTO dim_brand (brand_name)
     VALUES (?)
     ON DUPLICATE KEY UPDATE brand_name = VALUES(brand_name)`,
    [brandName]
  );
  const [rows] = await conn.query(
    'SELECT brand_key FROM dim_brand WHERE brand_name = ? LIMIT 1',
    [brandName]
  );
  return rows[0].brand_key;
};

const upsertProduct = async (conn, p, categoryKey, brandKey) => {
  await conn.query(
    `INSERT INTO dim_product (
       source_product_id, sku, product_name, category_key, brand_key, current_price
     ) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       sku = VALUES(sku),
       product_name = VALUES(product_name),
       category_key = VALUES(category_key),
       brand_key = VALUES(brand_key),
       current_price = VALUES(current_price)`,
    [
      p.source_product_id,
      p.sku,
      p.product_name,
      categoryKey,
      brandKey,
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

const upsertRegion = async (conn, regionName) => {
  await conn.query(
    `INSERT INTO dim_region (region_name)
     VALUES (?)
     ON DUPLICATE KEY UPDATE region_name = VALUES(region_name)`,
    [regionName]
  );
  const [rows] = await conn.query(
    'SELECT region_key FROM dim_region WHERE region_name = ? LIMIT 1',
    [regionName]
  );
  return rows[0].region_key;
};

const upsertProvince = async (conn, provinceName, regionKey) => {
  await conn.query(
    `INSERT INTO dim_province (province_name, region_key)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE province_name = VALUES(province_name)`,
    [provinceName, regionKey]
  );
  const [rows] = await conn.query(
    'SELECT province_key FROM dim_province WHERE province_name = ? AND region_key = ? LIMIT 1',
    [provinceName, regionKey]
  );
  return rows[0].province_key;
};

const upsertCity = async (conn, cityName, provinceKey) => {
  await conn.query(
    `INSERT INTO dim_city (city_name, province_key)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE city_name = VALUES(city_name)`,
    [cityName, provinceKey]
  );
  const [rows] = await conn.query(
    'SELECT city_key FROM dim_city WHERE city_name = ? AND province_key = ? LIMIT 1',
    [cityName, provinceKey]
  );
  return rows[0].city_key;
};

const upsertLocation = async (conn, cityKey) => {
  await conn.query(
    `INSERT INTO dim_location (city_key)
     VALUES (?)
     ON DUPLICATE KEY UPDATE city_key = VALUES(city_key)`,
    [cityKey]
  );
  const [rows] = await conn.query(
    'SELECT location_key FROM dim_location WHERE city_key = ? LIMIT 1',
    [cityKey]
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

const loadSnowflakeWarehouse = async (records = []) => {
  return withTransaction(snowflakePool, async (conn) => {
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
    const categoryCache = new Map();
    const brandCache = new Map();
    const productCache = new Map();
    const customerCache = new Map();
    const regionCache = new Map();
    const provinceCache = new Map();
    const cityCache = new Map();
    const locationCache = new Map();
    const paymentCache = new Map();

    let inserted = 0;
    let updated = 0;
    let unchanged = 0;

    for (const rec of records) {
      // 1. Standalone parent dimensions
      let dateKey = dateCache.get(rec.date.date_key);
      if (!dateKey) {
        dateKey = await upsertDate(conn, rec.date);
        dateCache.set(rec.date.date_key, dateKey);
      }

      let customerKey = customerCache.get(rec.customer.source_user_id);
      if (!customerKey) {
        customerKey = await upsertCustomer(conn, rec.customer);
        customerCache.set(rec.customer.source_user_id, customerKey);
      }

      let paymentKey = paymentCache.get(rec.payment.payment_method);
      if (!paymentKey) {
        paymentKey = await upsertPayment(conn, rec.payment);
        paymentCache.set(rec.payment.payment_method, paymentKey);
      }

      // 2. Product hierarchy: dim_category & dim_brand BEFORE dim_product
      let categoryKey = categoryCache.get(rec.product.category_name);
      if (!categoryKey) {
        categoryKey = await upsertCategory(conn, rec.product.category_name);
        categoryCache.set(rec.product.category_name, categoryKey);
      }

      let brandKey = brandCache.get(rec.product.brand_name);
      if (!brandKey) {
        brandKey = await upsertBrand(conn, rec.product.brand_name);
        brandCache.set(rec.product.brand_name, brandKey);
      }

      let productKey = productCache.get(rec.product.source_product_id);
      if (!productKey) {
        productKey = await upsertProduct(conn, rec.product, categoryKey, brandKey);
        productCache.set(rec.product.source_product_id, productKey);
      }

      // 3. Location hierarchy: dim_region -> dim_province -> dim_city -> dim_location
      let regionKey = regionCache.get(rec.location.region);
      if (!regionKey) {
        regionKey = await upsertRegion(conn, rec.location.region);
        regionCache.set(rec.location.region, regionKey);
      }

      const provKeyHash = `${rec.location.province}|${regionKey}`;
      let provinceKey = provinceCache.get(provKeyHash);
      if (!provinceKey) {
        provinceKey = await upsertProvince(conn, rec.location.province, regionKey);
        provinceCache.set(provKeyHash, provinceKey);
      }

      const cityKeyHash = `${rec.location.city}|${provinceKey}`;
      let cityKey = cityCache.get(cityKeyHash);
      if (!cityKey) {
        cityKey = await upsertCity(conn, rec.location.city, provinceKey);
        cityCache.set(cityKeyHash, cityKey);
      }

      let locationKey = locationCache.get(cityKey);
      if (!locationKey) {
        locationKey = await upsertLocation(conn, cityKey);
        locationCache.set(cityKey, locationKey);
      }

      // 4. Fact table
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
      schema: 'snowflake',
      inserted,
      updated,
      unchanged,
      reconciledDeleted,
    };
  });
};

module.exports = {
  loadSnowflakeWarehouse,
};
