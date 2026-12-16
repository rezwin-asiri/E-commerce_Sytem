const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

const { createServerConnection, operationalPool, dbNames, closePools } = require('../config/database');
const logger = require('../utils/logger');

const seedAdminUser = async () => {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || adminPassword.trim().length < 8) {
    throw new Error(
      'ADMIN_PASSWORD environment variable must be set (minimum 8 characters) before running the seed script.'
    );
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const [existing] = await operationalPool.query(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [adminEmail]
  );

  if (existing.length > 0) {
    await operationalPool.query(
      `UPDATE users
       SET first_name = ?, last_name = ?, password_hash = ?, role = 'admin', is_active = 1
       WHERE id = ?`,
      ['System', 'Administrator', passwordHash, existing[0].id]
    );
    return { action: 'updated', email: adminEmail };
  }

  await operationalPool.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, phone, role, is_active)
     VALUES (?, ?, ?, ?, ?, 'admin', 1)`,
    ['System', 'Administrator', adminEmail, passwordHash, '+639170000001']
  );
  return { action: 'created', email: adminEmail };
};

const runSeed = async ({ silent = false } = {}) => {
  const seedSqlPath = path.join(__dirname, 'seed.sql');
  let sql = fs.readFileSync(seedSqlPath, 'utf8');

  if (dbNames.operational !== 'ecommerce_db') {
    sql = sql.replace(/\becommerce_db\b/g, dbNames.operational);
  }

  const connection = await createServerConnection({ multipleStatements: true });
  try {
    await connection.query(sql);
  } finally {
    await connection.end();
  }

  const adminResult = await seedAdminUser();

  if (!silent) {
    logger.info(`Sample Philippine dataset seeded into '${dbNames.operational}' (idempotent).`);
    logger.info(`Admin account ${adminResult.action}: ${adminResult.email}`);
  }

  return adminResult;
};

if (require.main === module) {
  runSeed()
    .then(async () => {
      logger.info('Database seed completed successfully.');
      await closePools();
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error('Database seed failed', logger.formatErrorDetails(error));
      await closePools();
      process.exit(1);
    });
}

module.exports = {
  runSeed,
  seedAdminUser,
};
