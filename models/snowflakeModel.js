const { snowflakePool } = require('../config/database');

const getTotalSales = async () => {
  const [rows] = await snowflakePool.query(
    `SELECT
       COUNT(*) AS completed_order_items,
       COALESCE(SUM(quantity), 0) AS total_quantity,
       CAST(COALESCE(SUM(quantity * unit_price), 0) AS DECIMAL(12,2)) AS gross_sales,
       CAST(COALESCE(SUM(discount_amount), 0) AS DECIMAL(12,2)) AS total_discount,
       CAST(COALESCE(SUM(total_sales), 0) AS DECIMAL(12,2)) AS total_sales
     FROM fact_sales`
  );
  return rows[0];
};

const getMonthlySales = async () => {
  const [rows] = await snowflakePool.query(
    `SELECT
       dd.year_number,
       dd.month_number,
       dd.month_name,
       COALESCE(SUM(fs.quantity), 0) AS total_quantity,
       CAST(COALESCE(SUM(fs.total_sales), 0) AS DECIMAL(12,2)) AS total_sales
     FROM fact_sales fs
     INNER JOIN dim_date dd ON fs.date_key = dd.date_key
     GROUP BY dd.year_number, dd.month_number, dd.month_name
     ORDER BY dd.year_number ASC, dd.month_number ASC`
  );
  return rows;
};

const getTopProducts = async (limit = 10) => {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  const [rows] = await snowflakePool.query(
    `SELECT
       dp.source_product_id,
       dp.sku,
       dp.product_name,
       dc.category_name,
       db.brand_name,
       COALESCE(SUM(fs.quantity), 0) AS total_quantity,
       CAST(COALESCE(SUM(fs.total_sales), 0) AS DECIMAL(12,2)) AS total_sales
     FROM fact_sales fs
     INNER JOIN dim_product dp ON fs.product_key = dp.product_key
     INNER JOIN dim_category dc ON dp.category_key = dc.category_key
     INNER JOIN dim_brand db ON dp.brand_key = db.brand_key
     GROUP BY dp.source_product_id, dp.sku, dp.product_name, dc.category_name, db.brand_name
     ORDER BY total_sales DESC, total_quantity DESC, dp.source_product_id ASC
     LIMIT ?`,
    [safeLimit]
  );
  return rows;
};

const getSalesByCategory = async () => {
  const [rows] = await snowflakePool.query(
    `SELECT
       dc.category_name,
       COALESCE(SUM(fs.quantity), 0) AS total_quantity,
       CAST(COALESCE(SUM(fs.total_sales), 0) AS DECIMAL(12,2)) AS total_sales
     FROM fact_sales fs
     INNER JOIN dim_product dp ON fs.product_key = dp.product_key
     INNER JOIN dim_category dc ON dp.category_key = dc.category_key
     GROUP BY dc.category_name
     ORDER BY total_sales DESC, dc.category_name ASC`
  );
  return rows;
};

const getSalesByLocation = async () => {
  const [rows] = await snowflakePool.query(
    `SELECT
       dci.city_name AS city,
       dpr.province_name AS province,
       dr.region_name AS region,
       COALESCE(SUM(fs.quantity), 0) AS total_quantity,
       CAST(COALESCE(SUM(fs.total_sales), 0) AS DECIMAL(12,2)) AS total_sales
     FROM fact_sales fs
     INNER JOIN dim_location dl ON fs.location_key = dl.location_key
     INNER JOIN dim_city dci ON dl.city_key = dci.city_key
     INNER JOIN dim_province dpr ON dci.province_key = dpr.province_key
     INNER JOIN dim_region dr ON dpr.region_key = dr.region_key
     GROUP BY dci.city_name, dpr.province_name, dr.region_name
     ORDER BY total_sales DESC, dci.city_name ASC, dpr.province_name ASC`
  );
  return rows;
};

const getSalesByPayment = async () => {
  const [rows] = await snowflakePool.query(
    `SELECT
       dpay.payment_method,
       dpay.payment_category,
       COUNT(*) AS transaction_count,
       COALESCE(SUM(fs.quantity), 0) AS total_quantity,
       CAST(COALESCE(SUM(fs.total_sales), 0) AS DECIMAL(12,2)) AS total_sales
     FROM fact_sales fs
     INNER JOIN dim_payment dpay ON fs.payment_key = dpay.payment_key
     GROUP BY dpay.payment_method, dpay.payment_category
     ORDER BY total_sales DESC, dpay.payment_method ASC`
  );
  return rows;
};

const getCustomerSpending = async (limit = 20) => {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const [rows] = await snowflakePool.query(
    `SELECT
       dc.source_user_id,
       dc.full_name,
       dc.email,
       COALESCE(SUM(fs.quantity), 0) AS total_items,
       CAST(COALESCE(SUM(fs.total_sales), 0) AS DECIMAL(12,2)) AS total_spent
     FROM fact_sales fs
     INNER JOIN dim_customer dc ON fs.customer_key = dc.customer_key
     GROUP BY dc.source_user_id, dc.full_name, dc.email
     ORDER BY total_spent DESC, dc.source_user_id ASC
     LIMIT ?`,
    [safeLimit]
  );
  return rows;
};

module.exports = {
  getTotalSales,
  getMonthlySales,
  getTopProducts,
  getSalesByCategory,
  getSalesByLocation,
  getSalesByPayment,
  getCustomerSpending,
};
