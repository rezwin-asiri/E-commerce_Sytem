const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

// Star Schema Analytics
router.get('/star/total-sales', analyticsController.star.totalSales);
router.get('/star/monthly-sales', analyticsController.star.monthlySales);
router.get('/star/top-products', analyticsController.star.topProducts);
router.get('/star/sales-by-category', analyticsController.star.salesByCategory);
router.get('/star/sales-by-location', analyticsController.star.salesByLocation);
router.get('/star/sales-by-payment', analyticsController.star.salesByPayment);
router.get('/star/customer-spending', analyticsController.star.customerSpending);

// Snowflake Schema Analytics
router.get('/snowflake/total-sales', analyticsController.snowflake.totalSales);
router.get('/snowflake/monthly-sales', analyticsController.snowflake.monthlySales);
router.get('/snowflake/top-products', analyticsController.snowflake.topProducts);
router.get('/snowflake/sales-by-category', analyticsController.snowflake.salesByCategory);
router.get('/snowflake/sales-by-location', analyticsController.snowflake.salesByLocation);
router.get('/snowflake/sales-by-payment', analyticsController.snowflake.salesByPayment);
router.get('/snowflake/customer-spending', analyticsController.snowflake.customerSpending);

// Warehouse Comparison
router.get('/compare', analyticsController.compareSchemas);

module.exports = router;
