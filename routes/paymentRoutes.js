const express = require('express');
const paymentController = require('../controllers/paymentController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validationMiddleware');
const {
  createPaymentValidator,
  updatePaymentStatusValidator,
  orderIdParamValidator,
} = require('../validators/paymentValidator');

const router = express.Router();

router.use(authenticate);

router.post('/', createPaymentValidator, validateRequest, paymentController.createPayment);
router.get('/:orderId', orderIdParamValidator, validateRequest, paymentController.getPaymentsByOrder);
router.patch(
  '/:id/status',
  authorizeRoles('admin'),
  updatePaymentStatusValidator,
  validateRequest,
  paymentController.updatePaymentStatus
);

module.exports = router;
