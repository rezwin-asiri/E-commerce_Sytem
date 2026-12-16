process.env.NODE_ENV = 'test';

const dotenv = require('dotenv');
dotenv.config();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  process.env.JWT_SECRET = 'test_jwt_secret_for_automated_jest_suite_1234567890';
}

const bcrypt = require('bcryptjs');
const {
  operationalPool,
  starPool,
  snowflakePool,
  dbNames,
  closePools,
} = require('../config/database');
const { initializeDatabases } = require('../database/init');
const { generateToken } = require('../utils/generateToken');

const assertIsolatedTestDatabases = () => {
  const names = [dbNames.operational, dbNames.star, dbNames.snowflake];
  for (const name of names) {
    if (!name.endsWith('_test')) {
      throw new Error(`Safety check failed: database '${name}' does not end with '_test'.`);
    }
  }
};

const clearPoolTables = async (pool, tables) => {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of tables) {
      await conn.query(`TRUNCATE TABLE \`${table}\``);
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    conn.release();
  }
};

const resetTestDatabases = async () => {
  assertIsolatedTestDatabases();

  await clearPoolTables(operationalPool, [
    'payments',
    'order_items',
    'orders',
    'cart_items',
    'carts',
    'addresses',
    'products',
    'brands',
    'categories',
    'users',
  ]);

  await clearPoolTables(starPool, [
    'fact_sales',
    'dim_date',
    'dim_product',
    'dim_customer',
    'dim_location',
    'dim_payment',
  ]);

  await clearPoolTables(snowflakePool, [
    'fact_sales',
    'dim_date',
    'dim_product',
    'dim_category',
    'dim_brand',
    'dim_customer',
    'dim_location',
    'dim_city',
    'dim_province',
    'dim_region',
    'dim_payment',
  ]);
};

let initialized = false;

const setupTestEnvironment = async () => {
  assertIsolatedTestDatabases();
  if (!initialized) {
    await initializeDatabases({ silent: true });
    initialized = true;
  }
  await resetTestDatabases();
};

const seedBaseFixtures = async () => {
  const adminHash = await bcrypt.hash('AdminPass123!', 10);
  const customerHash = await bcrypt.hash('CustomerPass123!', 10);

  const [adminRes] = await operationalPool.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, phone, role)
     VALUES ('Admin', 'Tester', 'admin.test@example.ph', ?, '+639170000001', 'admin')`,
    [adminHash]
  );

  const [cust1Res] = await operationalPool.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, phone, role)
     VALUES ('Juan', 'Dela Cruz', 'juan.test@example.ph', ?, '+639171110001', 'customer')`,
    [customerHash]
  );

  const [cust2Res] = await operationalPool.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, phone, role)
     VALUES ('Maria', 'Santos', 'maria.test@example.ph', ?, '+639171110002', 'customer')`,
    [customerHash]
  );

  const [cat1Res] = await operationalPool.query(
    `INSERT INTO categories (name, slug, description)
     VALUES ('Electronics', 'electronics', 'Gadgets and tech')`
  );
  const [cat2Res] = await operationalPool.query(
    `INSERT INTO categories (name, slug, description)
     VALUES ('Groceries & Pantry', 'groceries-pantry', 'Local food and coffee')`
  );

  const [brand1Res] = await operationalPool.query(
    `INSERT INTO brands (name, slug, description)
     VALUES ('PinoyTech', 'pinoytech', 'Philippine tech brand')`
  );
  const [brand2Res] = await operationalPool.query(
    `INSERT INTO brands (name, slug, description)
     VALUES ('MindanaoCraft', 'mindanaocraft', 'Artisanal goods')`
  );

  const [prod1Res] = await operationalPool.query(
    `INSERT INTO products (category_id, brand_id, sku, name, description, price, stock_quantity)
     VALUES (?, ?, 'TEST-SKU-001', 'PinoyTech Wireless Earbuds', 'Wireless earbuds', 1500.00, 10)`,
    [cat1Res.insertId, brand1Res.insertId]
  );
  const [prod2Res] = await operationalPool.query(
    `INSERT INTO products (category_id, brand_id, sku, name, description, price, stock_quantity)
     VALUES (?, ?, 'TEST-SKU-002', 'MindanaoCraft Arabica Coffee', 'Mt. Apo coffee beans', 500.00, 20)`,
    [cat2Res.insertId, brand2Res.insertId]
  );

  const [addr1Res] = await operationalPool.query(
    `INSERT INTO addresses (user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default)
     VALUES (?, 'Juan Dela Cruz', '+639171110001', '12 Rizal Ave', 'Poblacion', 'Bongao', 'Tawi-Tawi', 'Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)', '7500', 1)`,
    [cust1Res.insertId]
  );

  const [addr2Res] = await operationalPool.query(
    `INSERT INTO addresses (user_id, recipient_name, phone, street_address, barangay, city, province, region, postal_code, is_default)
     VALUES (?, 'Maria Santos', '+639171110002', '45 Mabini St', 'Lahug', 'Cebu City', 'Cebu', 'Central Visayas (Region VII)', '6000', 1)`,
    [cust2Res.insertId]
  );

  const adminToken = generateToken({ id: adminRes.insertId, email: 'admin.test@example.ph', role: 'admin' });
  const customerToken = generateToken({ id: cust1Res.insertId, email: 'juan.test@example.ph', role: 'customer' });
  const customer2Token = generateToken({ id: cust2Res.insertId, email: 'maria.test@example.ph', role: 'customer' });

  return {
    admin: { id: adminRes.insertId, email: 'admin.test@example.ph', token: adminToken },
    customer1: { id: cust1Res.insertId, email: 'juan.test@example.ph', token: customerToken, addressId: addr1Res.insertId },
    customer2: { id: cust2Res.insertId, email: 'maria.test@example.ph', token: customer2Token, addressId: addr2Res.insertId },
    categories: { cat1Id: cat1Res.insertId, cat2Id: cat2Res.insertId },
    brands: { brand1Id: brand1Res.insertId, brand2Id: brand2Res.insertId },
    products: { prod1Id: prod1Res.insertId, prod2Id: prod2Res.insertId },
  };
};

const teardownTestEnvironment = async () => {
  await closePools();
};

module.exports = {
  setupTestEnvironment,
  resetTestDatabases,
  seedBaseFixtures,
  teardownTestEnvironment,
};
