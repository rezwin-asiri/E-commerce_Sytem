const cartModel = require('../models/cartModel');
const productModel = require('../models/productModel');
const { AppError, toCents, fromCents } = require('../utils/apiResponse');

const buildCartPayload = (cart, items) => {
  let subtotalCents = 0;
  let totalItems = 0;

  const formattedItems = items.map((item) => {
    const unitPriceCents = toCents(item.unit_price);
    const lineTotalCents = unitPriceCents * Number(item.quantity);
    subtotalCents += lineTotalCents;
    totalItems += Number(item.quantity);

    return {
      id: item.id,
      product_id: item.product_id,
      sku: item.sku,
      product_name: item.product_name,
      category_name: item.category_name,
      brand_name: item.brand_name,
      quantity: Number(item.quantity),
      unit_price: fromCents(unitPriceCents),
      line_total: fromCents(lineTotalCents),
      stock_quantity: Number(item.stock_quantity),
      is_active: Boolean(item.is_active),
    };
  });

  return {
    cart_id: cart.id,
    user_id: cart.user_id,
    items: formattedItems,
    total_items: totalItems,
    subtotal: fromCents(subtotalCents),
    total_amount: fromCents(subtotalCents),
  };
};

const getCart = async (userId) => {
  const cart = await cartModel.getOrCreateCart(userId);
  const items = await cartModel.findCartItems(cart.id);
  return buildCartPayload(cart, items);
};

const addToCart = async (userId, { product_id, quantity }) => {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError('Quantity must be a positive integer.', 400);
  }

  const product = await productModel.findById(product_id, { includeInactive: false });
  if (!product) {
    throw new AppError('Product not found or is currently unavailable.', 404);
  }

  const cart = await cartModel.getOrCreateCart(userId);
  const existingItem = await cartModel.findCartItemByProduct(cart.id, product_id);
  const targetQuantity = existingItem ? Number(existingItem.quantity) + qty : qty;

  if (targetQuantity > Number(product.stock_quantity)) {
    throw new AppError(
      `Insufficient stock for '${product.name}'. Available stock: ${product.stock_quantity}.`,
      400
    );
  }

  if (existingItem) {
    await cartModel.updateCartItemQuantity(existingItem.id, cart.id, targetQuantity);
  } else {
    await cartModel.insertCartItem(cart.id, product_id, targetQuantity);
  }

  const items = await cartModel.findCartItems(cart.id);
  return buildCartPayload(cart, items);
};

const updateCartItem = async (userId, itemId, { quantity }) => {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError('Quantity must be a positive integer.', 400);
  }

  const cart = await cartModel.getOrCreateCart(userId);
  const existingItem = await cartModel.findCartItemById(itemId, cart.id);
  if (!existingItem) {
    throw new AppError('Cart item not found.', 404);
  }

  const product = await productModel.findById(existingItem.product_id, { includeInactive: false });
  if (!product) {
    throw new AppError('Product is no longer available.', 400);
  }

  if (qty > Number(product.stock_quantity)) {
    throw new AppError(
      `Insufficient stock for '${product.name}'. Available stock: ${product.stock_quantity}.`,
      400
    );
  }

  await cartModel.updateCartItemQuantity(itemId, cart.id, qty);
  const items = await cartModel.findCartItems(cart.id);
  return buildCartPayload(cart, items);
};

const removeCartItem = async (userId, itemId) => {
  const cart = await cartModel.getOrCreateCart(userId);
  const removed = await cartModel.removeCartItem(itemId, cart.id);
  if (!removed) {
    throw new AppError('Cart item not found.', 404);
  }

  const items = await cartModel.findCartItems(cart.id);
  return buildCartPayload(cart, items);
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
};
