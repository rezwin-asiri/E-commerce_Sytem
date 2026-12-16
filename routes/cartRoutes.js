const express = require('express');
const cartController = require('../controllers/cartController');
const { authenticate } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validationMiddleware');
const {
  addToCartValidator,
  updateCartItemValidator,
  cartItemParamValidator,
} = require('../validators/cartValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', cartController.getCart);
router.post('/', addToCartValidator, validateRequest, cartController.addToCart);
router.put('/:itemId', updateCartItemValidator, validateRequest, cartController.updateCartItem);
router.delete('/:itemId', cartItemParamValidator, validateRequest, cartController.removeCartItem);

module.exports = router;
