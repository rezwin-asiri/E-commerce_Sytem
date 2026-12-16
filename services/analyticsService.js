const starModel = require('../models/starModel');
const snowflakeModel = require('../models/snowflakeModel');

const normalizeRows = (rows) => {
  return rows.map((row) => {
    const normalized = {};
    for (const [key, value] of Object.entries(row)) {
      if (value !== null && typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) {
        normalized[key] = Number(value);
      } else {
        normalized[key] = value;
      }
    }
    return normalized;
  });
};

const normalizeSummary = (row) => normalizeRows([row])[0];

const getStarAnalytics = {
  totalSales: async () => normalizeSummary(await starModel.getTotalSales()),
  monthlySales: async () => normalizeRows(await starModel.getMonthlySales()),
  topProducts: async (limit) => normalizeRows(await starModel.getTopProducts(limit)),
  salesByCategory: async () => normalizeRows(await starModel.getSalesByCategory()),
  salesByLocation: async () => normalizeRows(await starModel.getSalesByLocation()),
  salesByPayment: async () => normalizeRows(await starModel.getSalesByPayment()),
  customerSpending: async (limit) => normalizeRows(await starModel.getCustomerSpending(limit)),
};

const getSnowflakeAnalytics = {
  totalSales: async () => normalizeSummary(await snowflakeModel.getTotalSales()),
  monthlySales: async () => normalizeRows(await snowflakeModel.getMonthlySales()),
  topProducts: async (limit) => normalizeRows(await snowflakeModel.getTopProducts(limit)),
  salesByCategory: async () => normalizeRows(await snowflakeModel.getSalesByCategory()),
  salesByLocation: async () => normalizeRows(await snowflakeModel.getSalesByLocation()),
  salesByPayment: async () => normalizeRows(await snowflakeModel.getSalesByPayment()),
  customerSpending: async (limit) => normalizeRows(await snowflakeModel.getCustomerSpending(limit)),
};

const compareWarehouses = async () => {
  const [
    starTotal,
    snowTotal,
    starMonthly,
    snowMonthly,
    starTopProducts,
    snowTopProducts,
    starCategory,
    snowCategory,
    starLocation,
    snowLocation,
    starPayment,
    snowPayment,
    starCustomer,
    snowCustomer,
  ] = await Promise.all([
    getStarAnalytics.totalSales(),
    getSnowflakeAnalytics.totalSales(),
    getStarAnalytics.monthlySales(),
    getSnowflakeAnalytics.monthlySales(),
    getStarAnalytics.topProducts(10),
    getSnowflakeAnalytics.topProducts(10),
    getStarAnalytics.salesByCategory(),
    getSnowflakeAnalytics.salesByCategory(),
    getStarAnalytics.salesByLocation(),
    getSnowflakeAnalytics.salesByLocation(),
    getStarAnalytics.salesByPayment(),
    getSnowflakeAnalytics.salesByPayment(),
    getStarAnalytics.customerSpending(20),
    getSnowflakeAnalytics.customerSpending(20),
  ]);

  const sections = [
    ['totalSales', starTotal, snowTotal],
    ['monthlySales', starMonthly, snowMonthly],
    ['topProducts', starTopProducts, snowTopProducts],
    ['salesByCategory', starCategory, snowCategory],
    ['salesByLocation', starLocation, snowLocation],
    ['salesByPayment', starPayment, snowPayment],
    ['customerSpending', starCustomer, snowCustomer],
  ];

  const differences = [];
  for (const [name, starData, snowData] of sections) {
    if (JSON.stringify(starData) !== JSON.stringify(snowData)) {
      differences.push({ metric: name, star: starData, snowflake: snowData });
    }
  }

  return {
    equivalent: differences.length === 0,
    difference_count: differences.length,
    differences,
    summary_comparison: {
      star: starTotal,
      snowflake: snowTotal,
    },
    star: {
      total_sales: starTotal,
      monthly_sales: starMonthly,
      top_products: starTopProducts,
      sales_by_category: starCategory,
      sales_by_location: starLocation,
      sales_by_payment: starPayment,
      customer_spending: starCustomer,
    },
    snowflake: {
      total_sales: snowTotal,
      monthly_sales: snowMonthly,
      top_products: snowTopProducts,
      sales_by_category: snowCategory,
      sales_by_location: snowLocation,
      sales_by_payment: snowPayment,
      customer_spending: snowCustomer,
    },
  };
};

module.exports = {
  getStarAnalytics,
  getSnowflakeAnalytics,
  compareWarehouses,
};
