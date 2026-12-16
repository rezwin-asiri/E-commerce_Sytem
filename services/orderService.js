const { operationalPool, withTransaction } = require('../config/database');
const orderModel = require('../models/orderModel');
const cartModel = require('../models/cartModel');
const productModel = require('../models/productModel');
const customerModel = require('../models/customerModel');
const paymentModel = require('../models/paymentModel');
const { generateOrderReference } = require('../utils/generateOrderReference');
const { AppError, toCents, fromCents } = require('../utils/apiResponse');

const ALLOWED_STATUS_TRANSITIONS = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['completed'],
  completed: [],
  cancelled: [],
};

const CANCELLABLE_STATUSES = ['pending', 'processing'];

const restoreOrderInventory = async (connection, orderId) => {
  const items = await orderModel.findOrderItems(orderId, connection);
  for (const item of items) {
    await productModel.incrementStock(connection, item.product_id, item.quantity);
  }
};

const createOrderFromCart = async (userId, { address_id, discount_amount = 0 }) => {
  const requestedDiscountCents = toCents(discount_amount || 0);
  if (requestedDiscountCents < 0) {
    throw new AppError('Discount amount cannot be negative.', 400);
  }

  return withTransaction(operationalPool, async (conn) => {
    const address = await customerModel.findAddressByIdAndUserId(address_id, userId);
    if (!address) {
      throw new AppError('Shipping address not found for this customer.', 404);
    }

    const cart = await cartModel.getOrCreateCart(userId, conn);
    const cartItems = await cartModel.findCartItems(cart.id, conn);
    if (cartItems.length === 0) {
      throw new AppError('Cannot checkout with an empty shopping cart.', 400);
    }

    // Lock products in deterministic order to avoid deadlocks.
    const sortedCartItems = [...cartItems].sort((a, b) => a.product_id - b.product_id);
    const preparedItems = [];
    let subtotalCents = 0;

    for (const cartItem of sortedCartItems) {
      const product = await productModel.findByIdForUpdate(conn, cartItem.product_id);
      if (!product || !product.is_active) {
        throw new AppError(`Product '${cartItem.product_name}' is no longer available.`, 400);
      }

      if (Number(product.stock_quantity) < Number(cartItem.quantity)) {
        throw new AppError(
          `Insufficient stock for '${product.name}'. Requested: ${cartItem.quantity}, Available: ${product.stock_quantity}.`,
          400
        );
      }

      const deducted = await productModel.decrementStock(conn, product.id, cartItem.quantity);
      if (!deducted) {
        throw new AppError(`Unable to reserve stock for '${product.name}'.`, 409);
      }

      const unitPriceCents = toCents(product.price);
      const lineSubtotalCents = unitPriceCents * Number(cartItem.quantity);
      subtotalCents += lineSubtotalCents;

      preparedItems.push({
        product_id: product.id,
        product_name_snapshot: product.name,
        category_name_snapshot: product.category_name,
        brand_name_snapshot: product.brand_name,
        quantity: Number(cartItem.quantity),
        unit_price: fromCents(unitPriceCents).toFixed(2),
        lineSubtotalCents,
      });
    }

    if (requestedDiscountCents > subtotalCents) {
      throw new AppError('Discount amount cannot exceed order subtotal.', 400);
    }

    // Allocate order-level discount across items proportionally so SUM(line_total) === total_amount.
    let remainingDiscountCents = requestedDiscountCents;
    const orderItemsPayload = preparedItems.map((item, idx) => {
      let itemDiscountCents = 0;
      if (requestedDiscountCents > 0 && subtotalCents > 0) {
        if (idx === preparedItems.length - 1) {
          itemDiscountCents = Math.min(item.lineSubtotalCents, remainingDiscountCents);
        } else {
          itemDiscountCents = Math.min(
            item.lineSubtotalCents,
            Math.floor((requestedDiscountCents * item.lineSubtotalCents) / subtotalCents)
          );
          remainingDiscountCents -= itemDiscountCents;
        }
      }
      const lineTotalCents = item.lineSubtotalCents - itemDiscountCents;
      return {
        ...item,
        discount_amount: fromCents(itemDiscountCents).toFixed(2),
        line_total: fromCents(lineTotalCents).toFixed(2),
      };
    });

    const totalCents = subtotalCents - requestedDiscountCents;

    const order = await orderModel.createOrder(conn, {
      order_reference: generateOrderReference(),
      user_id: userId,
      address_id: address.id,
      shipping_recipient_name: address.recipient_name,
      shipping_phone: address.phone,
      shipping_street: address.street_address,
      shipping_barangay: address.barangay,
      shipping_city: address.city,
      shipping_province: address.province,
      shipping_region: address.region,
      shipping_postal_code: address.postal_code,
      status: 'pending',
      subtotal_amount: fromCents(subtotalCents).toFixed(2),
      discount_amount: fromCents(requestedDiscountCents).toFixed(2),
      total_amount: fromCents(totalCents).toFixed(2),
    });

    await orderModel.createOrderItems(
      conn,
      orderItemsPayload.map((item) => ({ ...item, order_id: order.id }))
    );

    await cartModel.clearCart(cart.id, conn);

    const items = await orderModel.findOrderItems(order.id, conn);
    return {
      ...order,
      items,
    };
  });
};

const listOrders = async (user, query = {}) => {
  const filters = {
    status: query.status || null,
    page: query.page || 1,
    limit: query.limit || 20,
  };
  if (user.role !== 'admin') {
    filters.userId = user.id;
  }
  return orderModel.findOrders(filters);
};

const getOrderDetails = async (user, orderId) => {
  const order = await orderModel.findOrderById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (user.role !== 'admin' && order.user_id !== user.id) {
    throw new AppError('Forbidden. You can only view your own orders.', 403);
  }
  const [items, payments] = await Promise.all([
    orderModel.findOrderItems(orderId),
    paymentModel.findByOrderId(orderId),
  ]);
  return {
    ...order,
    items,
    payments,
  };
};

const updateOrderStatus = async (orderId, newStatus) => {
  return withTransaction(operationalPool, async (conn) => {
    const order = await orderModel.findOrderByIdForUpdate(conn, orderId);
    if (!order) {
      throw new AppError('Order not found.', 404);
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(newStatus)) {
      throw new AppError(
        `Invalid order status transition from '${order.status}' to '${newStatus}'.`,
        400
      );
    }

    let markStockRestored = false;
    if (newStatus === 'cancelled' && !order.stock_restored) {
      await restoreOrderInventory(conn, orderId);
      markStockRestored = true;
    }

    const updatedOrder = await orderModel.updateOrderStatus(conn, orderId, newStatus, {
      markStockRestored,
    });
    const items = await orderModel.findOrderItems(orderId, conn);
    return {
      ...updatedOrder,
      items,
    };
  });
};

const cancelOrder = async (user, orderId) => {
  return withTransaction(operationalPool, async (conn) => {
    const order = await orderModel.findOrderByIdForUpdate(conn, orderId);
    if (!order) {
      throw new AppError('Order not found.', 404);
    }

    if (user.role !== 'admin' && order.user_id !== user.id) {
      throw new AppError('Forbidden. You can only cancel your own orders.', 403);
    }

    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      throw new AppError(
        `Order in status '${order.status}' cannot be cancelled.`,
        400
      );
    }

    let markStockRestored = false;
    if (!order.stock_restored) {
      await restoreOrderInventory(conn, orderId);
      markStockRestored = true;
    }

    const updatedOrder = await orderModel.updateOrderStatus(conn, orderId, 'cancelled', {
      markStockRestored,
    });
    const items = await orderModel.findOrderItems(orderId, conn);
    return {
      ...updatedOrder,
      items,
    };
  });
};

module.exports = {
  ALLOWED_STATUS_TRANSITIONS,
  createOrderFromCart,
  listOrders,
  getOrderDetails,
  updateOrderStatus,
  cancelOrder,
};
