const paymentService = require('../services/paymentService');
const { sendSuccess } = require('../utils/apiResponse');

const createPayment = async (req, res, next) => {
  try {
    const payment = await paymentService.createSimulatedPayment(req.user, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Simulated payment created successfully.',
      data: payment,
    });
  } catch (error) {
    return next(error);
  }
};

const getPaymentsByOrder = async (req, res, next) => {
  try {
    const payments = await paymentService.getPaymentsByOrderId(
      req.user,
      Number(req.params.orderId)
    );
    return sendSuccess(res, {
      message: 'Payment history retrieved successfully.',
      data: payments,
    });
  } catch (error) {
    return next(error);
  }
};

const updatePaymentStatus = async (req, res, next) => {
  try {
    const payment = await paymentService.updateSimulatedPaymentStatus(
      Number(req.params.id),
      req.body.payment_status
    );
    return sendSuccess(res, {
      message: 'Simulated payment status updated successfully.',
      data: payment,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createPayment,
  getPaymentsByOrder,
  updatePaymentStatus,
};
