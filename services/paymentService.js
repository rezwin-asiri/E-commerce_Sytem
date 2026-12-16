const { operationalPool, withTransaction } = require('../config/database');
const paymentModel = require('../models/paymentModel');
const orderModel = require('../models/orderModel');
const { generatePaymentReference } = require('../utils/generateOrderReference');
const { AppError, toCents } = require('../utils/apiResponse');

const ALLOWED_PAYMENT_TRANSITIONS = {
  pending: ['paid', 'failed'],
  paid: ['refunded'],
  failed: [],
  refunded: [],
};

const createSimulatedPayment = async (user, { order_id, payment_method, amount }) => {
  return withTransaction(operationalPool, async (conn) => {
    const order = await orderModel.findOrderByIdForUpdate(conn, order_id);
    if (!order) {
      throw new AppError('Order not found.', 404);
    }

    if (user.role !== 'admin' && order.user_id !== user.id) {
      throw new AppError('Forbidden. You can only pay for your own orders.', 403);
    }

    if (order.status === 'cancelled') {
      throw new AppError('Cannot create a payment for a cancelled order.', 400);
    }

    const existingPayment = await paymentModel.findActiveOrPaidByOrderIdForUpdate(conn, order_id);
    if (existingPayment) {
      throw new AppError(
        `Duplicate payment prevented. Order already has a '${existingPayment.payment_status}' payment (${existingPayment.payment_reference}).`,
        409
      );
    }

    if (amount !== undefined && toCents(amount) !== toCents(order.total_amount)) {
      throw new AppError(
        `Payment amount (${Number(amount).toFixed(2)}) does not match order total (${Number(order.total_amount).toFixed(2)}).`,
        400
      );
    }

    const payment = await paymentModel.createPayment(conn, {
      order_id,
      user_id: order.user_id,
      payment_reference: generatePaymentReference(),
      payment_method,
      payment_status: 'pending',
      amount: Number(order.total_amount).toFixed(2),
      paid_at: null,
    });

    return {
      ...payment,
      is_simulated: true,
      simulation_notice: 'Simulated payment record created. Only an authorized administrator can confirm payment settlement.',
    };
  });
};

const getPaymentsByOrderId = async (user, orderId) => {
  const order = await orderModel.findOrderById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  if (user.role !== 'admin' && order.user_id !== user.id) {
    throw new AppError('Forbidden. You can only view payment history for your own orders.', 403);
  }

  const payments = await paymentModel.findByOrderId(orderId);
  return payments.map((payment) => ({
    ...payment,
    is_simulated: Boolean(payment.is_simulated),
    simulation_notice: 'Simulated payment record (no real gateway transaction).',
  }));
};

const updateSimulatedPaymentStatus = async (paymentId, newStatus) => {
  return withTransaction(operationalPool, async (conn) => {
    const payment = await paymentModel.findByIdForUpdate(conn, paymentId);
    if (!payment) {
      throw new AppError('Payment record not found.', 404);
    }

    const allowedNext = ALLOWED_PAYMENT_TRANSITIONS[payment.payment_status] || [];
    if (!allowedNext.includes(newStatus)) {
      throw new AppError(
        `Invalid payment status transition from '${payment.payment_status}' to '${newStatus}'.`,
        400
      );
    }

    let paidAt = payment.paid_at;
    if (newStatus === 'paid') {
      paidAt = new Date();
    }

    const updated = await paymentModel.updatePaymentStatus(conn, paymentId, newStatus, paidAt);
    return {
      ...updated,
      is_simulated: Boolean(updated.is_simulated),
      simulation_notice: 'Simulated payment status updated by authorized administrator.',
    };
  });
};

module.exports = {
  ALLOWED_PAYMENT_TRANSITIONS,
  createSimulatedPayment,
  getPaymentsByOrderId,
  updateSimulatedPaymentStatus,
};
