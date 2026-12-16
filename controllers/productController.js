const productService = require('../services/productService');
const { sendSuccess } = require('../utils/apiResponse');

const getAllProducts = async (req, res, next) => {
  try {
    const result = await productService.listProducts(req.query, req.user);
    return sendSuccess(res, {
      message: 'Products retrieved successfully.',
      data: result.items,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const product = await productService.getProductById(Number(req.params.id), req.user);
    return sendSuccess(res, {
      message: 'Product retrieved successfully.',
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const product = await productService.createProduct(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Product created successfully.',
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const product = await productService.updateProduct(Number(req.params.id), req.body);
    return sendSuccess(res, {
      message: 'Product updated successfully.',
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    const product = await productService.deactivateProduct(Number(req.params.id));
    return sendSuccess(res, {
      message: 'Product deactivated successfully.',
      data: product,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
