const orderService = require('../services/orderService');
const { sendSuccess } = require('../utils/apiResponse');

const createOrder = async (req, res, next) => {
  try {
    const order = await orderService.createOrderFromCart(req.user.id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Order placed successfully.',
      data: order,
    });
  } catch (error) {
    return next(error);
  }
};

const getOrders = async (req, res, next) => {
  try {
    const result = await orderService.listOrders(req.user, req.query);
    return sendSuccess(res, {
      message: 'Orders retrieved successfully.',
      data: result.items,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
};

const getOrderById = async (req, res, next) => {
  try {
    const order = await orderService.getOrderDetails(req.user, Number(req.params.id));
    return sendSuccess(res, {
      message: 'Order details retrieved successfully.',
      data: order,
    });
  } catch (error) {
    return next(error);
  }
};

const updateOrderStatus = async (req, res, next) => {
  try {
    const order = await orderService.updateOrderStatus(Number(req.params.id), req.body.status);
    return sendSuccess(res, {
      message: 'Order status updated successfully.',
      data: order,
    });
  } catch (error) {
    return next(error);
  }
};

const cancelOrder = async (req, res, next) => {
  try {
    const order = await orderService.cancelOrder(req.user, Number(req.params.id));
    return sendSuccess(res, {
      message: 'Order cancelled and inventory restored successfully.',
      data: order,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
};
