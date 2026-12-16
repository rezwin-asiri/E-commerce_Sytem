const cartService = require('../services/cartService');
const { sendSuccess } = require('../utils/apiResponse');

const getCart = async (req, res, next) => {
  try {
    const cart = await cartService.getCart(req.user.id);
    return sendSuccess(res, {
      message: 'Shopping cart retrieved successfully.',
      data: cart,
    });
  } catch (error) {
    return next(error);
  }
};

const addToCart = async (req, res, next) => {
  try {
    const cart = await cartService.addToCart(req.user.id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Item added to shopping cart.',
      data: cart,
    });
  } catch (error) {
    return next(error);
  }
};

const updateCartItem = async (req, res, next) => {
  try {
    const cart = await cartService.updateCartItem(
      req.user.id,
      Number(req.params.itemId),
      req.body
    );
    return sendSuccess(res, {
      message: 'Shopping cart item updated.',
      data: cart,
    });
  } catch (error) {
    return next(error);
  }
};

const removeCartItem = async (req, res, next) => {
  try {
    const cart = await cartService.removeCartItem(req.user.id, Number(req.params.itemId));
    return sendSuccess(res, {
      message: 'Shopping cart item removed.',
      data: cart,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
};
