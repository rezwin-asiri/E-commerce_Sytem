const analyticsService = require('../services/analyticsService');
const { sendSuccess } = require('../utils/apiResponse');

const createSchemaController = (schemaLabel, serviceObj) => ({
  totalSales: async (req, res, next) => {
    try {
      const data = await serviceObj.totalSales();
      return sendSuccess(res, {
        message: `${schemaLabel} total sales retrieved successfully.`,
        data,
      });
    } catch (error) {
      return next(error);
    }
  },
  monthlySales: async (req, res, next) => {
    try {
      const data = await serviceObj.monthlySales();
      return sendSuccess(res, {
        message: `${schemaLabel} monthly sales retrieved successfully.`,
        data,
      });
    } catch (error) {
      return next(error);
    }
  },
  topProducts: async (req, res, next) => {
    try {
      const data = await serviceObj.topProducts(req.query.limit);
      return sendSuccess(res, {
        message: `${schemaLabel} top products retrieved successfully.`,
        data,
      });
    } catch (error) {
      return next(error);
    }
  },
  salesByCategory: async (req, res, next) => {
    try {
      const data = await serviceObj.salesByCategory();
      return sendSuccess(res, {
        message: `${schemaLabel} sales by category retrieved successfully.`,
        data,
      });
    } catch (error) {
      return next(error);
    }
  },
  salesByLocation: async (req, res, next) => {
    try {
      const data = await serviceObj.salesByLocation();
      return sendSuccess(res, {
        message: `${schemaLabel} sales by location retrieved successfully.`,
        data,
      });
    } catch (error) {
      return next(error);
    }
  },
  salesByPayment: async (req, res, next) => {
    try {
      const data = await serviceObj.salesByPayment();
      return sendSuccess(res, {
        message: `${schemaLabel} sales by payment method retrieved successfully.`,
        data,
      });
    } catch (error) {
      return next(error);
    }
  },
  customerSpending: async (req, res, next) => {
    try {
      const data = await serviceObj.customerSpending(req.query.limit);
      return sendSuccess(res, {
        message: `${schemaLabel} customer spending retrieved successfully.`,
        data,
      });
    } catch (error) {
      return next(error);
    }
  },
});

const star = createSchemaController('Star Schema', analyticsService.getStarAnalytics);
const snowflake = createSchemaController('Snowflake Schema', analyticsService.getSnowflakeAnalytics);

const compareSchemas = async (req, res, next) => {
  try {
    const comparison = await analyticsService.compareWarehouses();
    return sendSuccess(res, {
      message: 'Star Schema and Snowflake Schema comparison completed.',
      data: comparison,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  star,
  snowflake,
  compareSchemas,
};
