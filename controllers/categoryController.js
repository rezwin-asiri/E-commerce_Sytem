const productService = require('../services/productService');
const { sendSuccess } = require('../utils/apiResponse');

const getAllCategories = async (req, res, next) => {
  try {
    const categories = await productService.listCategories(req.user);
    return sendSuccess(res, {
      message: 'Categories retrieved successfully.',
      data: categories,
    });
  } catch (error) {
    return next(error);
  }
};

const getCategoryById = async (req, res, next) => {
  try {
    const category = await productService.getCategoryById(Number(req.params.id), req.user);
    return sendSuccess(res, {
      message: 'Category retrieved successfully.',
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const category = await productService.createCategory(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Category created successfully.',
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const category = await productService.updateCategory(Number(req.params.id), req.body);
    return sendSuccess(res, {
      message: 'Category updated successfully.',
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const category = await productService.deactivateCategory(Number(req.params.id));
    return sendSuccess(res, {
      message: 'Category deactivated successfully.',
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
