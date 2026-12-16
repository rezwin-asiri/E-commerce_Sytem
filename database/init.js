const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const { createServerConnection, dbNames, closePools } = require('../config/database');
const logger = require('../utils/logger');

const SQL_SCRIPTS = [
  { file: 'ecommerce.sql', defaultDb: 'ecommerce_db', targetDb: () => dbNames.operational },
  { file: 'star_schema.sql', defaultDb: 'ecommerce_star_dw', targetDb: () => dbNames.star },
  { file: 'snowflake_schema.sql', defaultDb: 'ecommerce_snowflake_dw', targetDb: () => dbNames.snowflake },
];

const initializeDatabases = async ({ silent = false } = {}) => {
  const connection = await createServerConnection({ multipleStatements: true });
  try {
    for (const script of SQL_SCRIPTS) {
      const filePath = path.join(__dirname, script.file);
      let sql = fs.readFileSync(filePath, 'utf8');
      const targetName = script.targetDb();

      if (targetName !== script.defaultDb) {
        const regex = new RegExp(`\\b${script.defaultDb}\\b`, 'g');
        sql = sql.replace(regex, targetName);
      }

      await connection.query(sql);
      if (!silent) {
        logger.info(`Initialized database '${targetName}' from database/${script.file}`);
      }
    }
  } finally {
    await connection.end();
  }
};

if (require.main === module) {
  initializeDatabases()
    .then(async () => {
      logger.info('All MySQL databases initialized successfully.');
      await closePools();
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error('Database initialization failed', logger.formatErrorDetails(error));
      await closePools();
      process.exit(1);
    });
}

module.exports = {
  initializeDatabases,
};
