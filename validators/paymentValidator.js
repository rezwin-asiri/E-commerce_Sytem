const { body, param } = require('express-validator');

const PAYMENT_METHODS = ['Cash on Delivery', 'GCash', 'Bank Transfer'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

const createPaymentValidator = [
  body('order_id')
    .isInt({ min: 1 })
    .withMessage('order_id must be a positive integer.'),
  body('payment_method')
    .trim()
    .notEmpty()
    .withMessage('payment_method is required.')
    .isIn(PAYMENT_METHODS)
    .withMessage(`payment_method must be one of: ${PAYMENT_METHODS.join(', ')}`),
];

const updatePaymentStatusValidator = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Payment ID must be a positive integer.'),
  body('payment_status')
    .trim()
    .notEmpty()
    .withMessage('payment_status is required.')
    .isIn(PAYMENT_STATUSES)
    .withMessage(`payment_status must be one of: ${PAYMENT_STATUSES.join(', ')}`),
];

const orderIdParamValidator = [
  param('orderId')
    .isInt({ min: 1 })
    .withMessage('orderId must be a positive integer.'),
];

module.exports = {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  createPaymentValidator,
  updatePaymentStatusValidator,
  orderIdParamValidator,
};
