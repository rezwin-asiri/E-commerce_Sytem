const authService = require('../services/authService');
const { sendSuccess } = require('../utils/apiResponse');

const getProfile = async (req, res, next) => {
  try {
    const profile = await authService.getProfile(req.user.id);
    return sendSuccess(res, {
      message: 'Customer profile retrieved successfully.',
      data: profile,
    });
  } catch (error) {
    return next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const updated = await authService.updateProfile(req.user.id, req.body);
    return sendSuccess(res, {
      message: 'Customer profile updated successfully.',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
};

const getAddresses = async (req, res, next) => {
  try {
    const addresses = await authService.getAddresses(req.user.id);
    return sendSuccess(res, {
      message: 'Customer addresses retrieved successfully.',
      data: addresses,
    });
  } catch (error) {
    return next(error);
  }
};

const createAddress = async (req, res, next) => {
  try {
    const address = await authService.createAddress(req.user.id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Shipping address created successfully.',
      data: address,
    });
  } catch (error) {
    return next(error);
  }
};

const updateAddress = async (req, res, next) => {
  try {
    const address = await authService.updateAddress(req.user.id, Number(req.params.id), req.body);
    return sendSuccess(res, {
      message: 'Shipping address updated successfully.',
      data: address,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteAddress = async (req, res, next) => {
  try {
    const result = await authService.deleteAddress(req.user.id, Number(req.params.id));
    return sendSuccess(res, {
      message: 'Shipping address deleted successfully.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
};
