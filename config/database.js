const mysql = require('mysql2/promise');
const { authPlugins: mysqlAuthPlugins } = require('mysql2');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Always load environment variables from project root .env before reading DB_* values
dotenv.config({
  path: path.resolve(__dirname, '../.env'),
});

if (!process.env.DB_PASSWORD) {
  throw new Error(
    'DB_PASSWORD is missing or empty. Please enter your MySQL password privately in C:\\ecommerce-backend\\.env.'
  );
}

const isTestEnv = process.env.NODE_ENV === 'test';
const dbHost = (process.env.DB_HOST || '127.0.0.1').trim();
const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(dbHost.toLowerCase());
const useSsl = String(process.env.DB_SSL || '').toLowerCase() === 'true';

// Configure caching_sha2_password authentication securely
const authOptions = {};
let serverPublicKey = null;

if (process.env.DB_PUBLIC_KEY_PATH) {
  const resolvedKeyPath = path.resolve(__dirname, '..', process.env.DB_PUBLIC_KEY_PATH);
  serverPublicKey = fs.readFileSync(resolvedKeyPath);
  authOptions.serverPublicKey = serverPublicKey;
} else if (!isLocalHost && !useSsl) {
  throw new Error(
    'Remote MySQL connections require TLS (DB_SSL=true) or a trusted RSA public key (DB_PUBLIC_KEY_PATH).'
  );
}

// Allow RSA public key retrieval ONLY on verified loopback hosts when no pinned key or TLS is provided
const allowLoopbackPublicKeyRetrieval = Boolean(isLocalHost && !serverPublicKey && !useSsl);

const authPlugins =
  mysqlAuthPlugins && typeof mysqlAuthPlugins.caching_sha2_password === 'function'
    ? {
        caching_sha2_password: mysqlAuthPlugins.caching_sha2_password(authOptions),
      }
    : undefined;

const resolveDatabaseName = (configuredName, defaultName) => {
  const baseName = (configuredName || defaultName).trim();
  if (isTestEnv && !baseName.endsWith('_test')) {
    return `${baseName}_test`;
  }
  return baseName;
};

const dbNames = {
  operational: resolveDatabaseName(process.env.DB_NAME, 'ecommerce_db'),
  star: resolveDatabaseName(process.env.STAR_DB_NAME, 'ecommerce_star_dw'),
  snowflake: resolveDatabaseName(process.env.SNOWFLAKE_DB_NAME, 'ecommerce_snowflake_dw'),
};

const baseConfig = {
  host: dbHost,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  ...(serverPublicKey ? { serverPublicKey } : {}),
  ...(allowLoopbackPublicKeyRetrieval ? { allowPublicKeyRetrieval: true } : {}),
  ...(useSsl ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } } : {}),
  ...(authPlugins ? { authPlugins } : {}),
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: '+00:00',
  connectTimeout: 10000,
};

const operationalPool = mysql.createPool({
  ...baseConfig,
  database: dbNames.operational,
});

const starPool = mysql.createPool({
  ...baseConfig,
  database: dbNames.star,
});

const snowflakePool = mysql.createPool({
  ...baseConfig,
  database: dbNames.snowflake,
});

const createServerConnection = async ({ multipleStatements = false } = {}) => {
  return mysql.createConnection({
    host: baseConfig.host,
    port: baseConfig.port,
    user: baseConfig.user,
    password: baseConfig.password,
    ...(baseConfig.serverPublicKey ? { serverPublicKey: baseConfig.serverPublicKey } : {}),
    ...(baseConfig.allowPublicKeyRetrieval ? { allowPublicKeyRetrieval: true } : {}),
    ...(baseConfig.ssl ? { ssl: baseConfig.ssl } : {}),
    ...(baseConfig.authPlugins ? { authPlugins: baseConfig.authPlugins } : {}),
    charset: baseConfig.charset,
    timezone: baseConfig.timezone,
    connectTimeout: baseConfig.connectTimeout,
    multipleStatements,
  });
};

const testSinglePool = async (pool, label, dbName) => {
  const connection = await pool.getConnection();
  try {
    await connection.query('SELECT 1 AS ok');
    return { label, database: dbName, connected: true };
  } finally {
    connection.release();
  }
};

const testConnections = async () => {
  const results = await Promise.all([
    testSinglePool(operationalPool, 'operational', dbNames.operational),
    testSinglePool(starPool, 'star', dbNames.star),
    testSinglePool(snowflakePool, 'snowflake', dbNames.snowflake),
  ]);
  return results;
};

const withTransaction = async (pool, callback) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      // Preserve the original error
    }
    throw error;
  } finally {
    connection.release();
  }
};

let poolsClosed = false;

const closePools = async () => {
  if (poolsClosed) {
    return;
  }
  poolsClosed = true;
  await Promise.allSettled([
    operationalPool.end(),
    starPool.end(),
    snowflakePool.end(),
  ]);
};

module.exports = {
  baseConfig,
  dbNames,
  operationalPool,
  starPool,
  snowflakePool,
  createServerConnection,
  testConnections,
  withTransaction,
  closePools,
};
