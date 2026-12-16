const dotenv = require('dotenv');

dotenv.config();

const { starPool, snowflakePool, closePools } = require('../config/database');
const { extractCompletedSales } = require('./extract');
const { transformSalesRecords } = require('./transform');
const { loadStarWarehouse } = require('./loadStar');
const { loadSnowflakeWarehouse } = require('./loadSnowflake');
const logger = require('../utils/logger');

const verifyWarehouseParity = async () => {
  const query = `
    SELECT
      COUNT(*) AS fact_row_count,
      COALESCE(SUM(quantity), 0) AS total_quantity,
      CAST(COALESCE(SUM(total_sales), 0) AS DECIMAL(12,2)) AS total_sales
    FROM fact_sales
  `;

  const [[starSummary], [snowflakeSummary]] = await Promise.all([
    starPool.query(query),
    snowflakePool.query(query),
  ]);

  const starStats = {
    fact_row_count: Number(starSummary[0].fact_row_count),
    total_quantity: Number(starSummary[0].total_quantity),
    total_sales: Number(starSummary[0].total_sales),
  };

  const snowflakeStats = {
    fact_row_count: Number(snowflakeSummary[0].fact_row_count),
    total_quantity: Number(snowflakeSummary[0].total_quantity),
    total_sales: Number(snowflakeSummary[0].total_sales),
  };

  const matched =
    starStats.fact_row_count === snowflakeStats.fact_row_count &&
    starStats.total_quantity === snowflakeStats.total_quantity &&
    starStats.total_sales === snowflakeStats.total_sales;

  return {
    matched,
    star: starStats,
    snowflake: snowflakeStats,
  };
};

const runEtl = async () => {
  const startedAt = Date.now();
  const rawRows = await extractCompletedSales();
  const { records, rejected, stats } = transformSalesRecords(rawRows);

  const [starLoad, snowflakeLoad] = await Promise.all([
    loadStarWarehouse(records),
    loadSnowflakeWarehouse(records),
  ]);

  const verification = await verifyWarehouseParity();
  const durationMs = Date.now() - startedAt;

  return {
    durationMs,
    extracted: stats.extractedCount,
    transformed: stats.transformedCount,
    rejected: stats.rejectedCount,
    duplicatesRemoved: stats.duplicatesRemoved,
    rejectedDetails: rejected,
    star: starLoad,
    snowflake: snowflakeLoad,
    verification,
  };
};

if (require.main === module) {
  runEtl()
    .then(async (summary) => {
      logger.info('ETL execution completed successfully.');
      console.log('\n=== ETL EXECUTION SUMMARY ===');
      console.log(`Extracted records   : ${summary.extracted}`);
      console.log(`Transformed records : ${summary.transformed}`);
      console.log(`Rejected records    : ${summary.rejected}`);
      console.log(`Duplicates removed  : ${summary.duplicatesRemoved}`);
      console.log(
        `Star Warehouse      : inserted=${summary.star.inserted}, updated=${summary.star.updated}, unchanged=${summary.star.unchanged}, reconciledDeleted=${summary.star.reconciledDeleted}`
      );
      console.log(
        `Snowflake Warehouse : inserted=${summary.snowflake.inserted}, updated=${summary.snowflake.updated}, unchanged=${summary.snowflake.unchanged}, reconciledDeleted=${summary.snowflake.reconciledDeleted}`
      );
      console.log('\n=== WAREHOUSE CONSISTENCY CHECK ===');
      console.log('Star Schema      :', summary.verification.star);
      console.log('Snowflake Schema :', summary.verification.snowflake);
      console.log(`Matched          : ${summary.verification.matched}`);
      console.log(`Duration         : ${summary.durationMs} ms\n`);

      await closePools();
      if (!summary.verification.matched) {
        process.exit(1);
      }
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error('ETL execution failed', logger.formatErrorDetails(error));
      await closePools();
      process.exit(1);
    });
}

module.exports = {
  runEtl,
  verifyWarehouseParity,
};
