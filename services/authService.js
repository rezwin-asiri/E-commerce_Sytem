const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const customerModel = require('../models/customerModel');
const { generateToken } = require('../utils/generateToken');
const { AppError } = require('../utils/apiResponse');

const SALT_ROUNDS = 10;

const registerCustomer = async ({ first_name, last_name, email, password, phone }) => {
  const existingUser = await userModel.findByEmail(email);
  if (existingUser) {
    throw new AppError('Email address is already registered.', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Public registration always creates a customer account.
  const user = await userModel.create({
    first_name,
    last_name,
    email,
    password_hash: passwordHash,
    phone,
    role: 'customer',
  });

  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
};

const loginUser = async ({ email, password }) => {
  const userWithPassword = await userModel.findByEmailWithPassword(email);
  if (!userWithPassword || !userWithPassword.is_active) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, userWithPassword.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const { password_hash, ...safeUser } = userWithPassword;
  const token = generateToken({
    id: safeUser.id,
    email: safeUser.email,
    role: safeUser.role,
  });

  return { user: safeUser, token };
};

const getProfile = async (userId) => {
  const user = await userModel.findById(userId);
  if (!user) {
    throw new AppError('Customer profile not found.', 404);
  }
  return user;
};

const updateProfile = async (userId, payload) => {
  const updated = await userModel.updateProfile(userId, payload);
  if (!updated) {
    throw new AppError('Customer profile not found.', 404);
  }
  return updated;
};

const getAddresses = async (userId) => {
  return customerModel.findAddressesByUserId(userId);
};

const createAddress = async (userId, addressData) => {
  return customerModel.createAddress(userId, addressData);
};

const updateAddress = async (userId, addressId, addressData) => {
  const existing = await customerModel.findAddressById(addressId);
  if (!existing) {
    throw new AppError('Address not found.', 404);
  }
  if (existing.user_id !== userId) {
    throw new AppError('Forbidden. You cannot modify another customer\'s address.', 403);
  }
  return customerModel.updateAddress(addressId, userId, addressData);
};

const deleteAddress = async (userId, addressId) => {
  const existing = await customerModel.findAddressById(addressId);
  if (!existing) {
    throw new AppError('Address not found.', 404);
  }
  if (existing.user_id !== userId) {
    throw new AppError('Forbidden. You cannot delete another customer\'s address.', 403);
  }
  await customerModel.deleteAddress(addressId, userId);
  return { deleted: true, id: Number(addressId) };
};

module.exports = {
  registerCustomer,
  loginUser,
  getProfile,
  updateProfile,
  getAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
};
