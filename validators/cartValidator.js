const { body, param } = require('express-validator');

const addToCartValidator = [
  body('product_id')
    .isInt({ min: 1 })
    .withMessage('product_id must be a positive integer.'),
  body('quantity')
    .isInt({ min: 1, max: 1000 })
    .withMessage('quantity must be a positive integer between 1 and 1000.'),
];

const updateCartItemValidator = [
  param('itemId')
    .isInt({ min: 1 })
    .withMessage('itemId must be a positive integer.'),
  body('quantity')
    .isInt({ min: 1, max: 1000 })
    .withMessage('quantity must be a positive integer between 1 and 1000.'),
];

const cartItemParamValidator = [
  param('itemId')
    .isInt({ min: 1 })
    .withMessage('itemId must be a positive integer.'),
];

module.exports = {
  addToCartValidator,
  updateCartItemValidator,
  cartItemParamValidator,
};
