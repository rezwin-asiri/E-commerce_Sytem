const express = require('express');
const orderController = require('../controllers/orderController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validationMiddleware');
const {
  orderIdParamValidator,
  createOrderValidator,
  updateOrderStatusValidator,
} = require('../validators/orderValidator');

const router = express.Router();

router.use(authenticate);

router.post('/', createOrderValidator, validateRequest, orderController.createOrder);
router.get('/', orderController.getOrders);
router.get('/:id', orderIdParamValidator, validateRequest, orderController.getOrderById);

router.patch(
  '/:id/status',
  authorizeRoles('admin'),
  updateOrderStatusValidator,
  validateRequest,
  orderController.updateOrderStatus
);

router.patch(
  '/:id/cancel',
  orderIdParamValidator,
  validateRequest,
  orderController.cancelOrder
);

module.exports = router;
