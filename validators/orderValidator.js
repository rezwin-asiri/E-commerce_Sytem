const { body, param } = require('express-validator');

const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'completed', 'cancelled'];

const orderIdParamValidator = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Order ID must be a positive integer.'),
];

const createOrderValidator = [
  body('address_id')
    .isInt({ min: 1 })
    .withMessage('address_id must be a positive integer.'),
  body('discount_amount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('discount_amount must be a non-negative number.'),
];

const updateOrderStatusValidator = [
  ...orderIdParamValidator,
  body('status')
    .trim()
    .notEmpty()
    .withMessage('status is required.')
    .isIn(ORDER_STATUSES)
    .withMessage(`status must be one of: ${ORDER_STATUSES.join(', ')}`),
];

module.exports = {
  ORDER_STATUSES,
  orderIdParamValidator,
  createOrderValidator,
  updateOrderStatusValidator,
};
