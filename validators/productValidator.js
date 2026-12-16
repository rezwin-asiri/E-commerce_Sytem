const { body, param, query } = require('express-validator');

const idParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('ID must be a positive integer.'),
];

const createProductValidator = [
  body('category_id')
    .isInt({ min: 1 })
    .withMessage('Valid category_id is required.'),
  body('brand_id')
    .isInt({ min: 1 })
    .withMessage('Valid brand_id is required.'),
  body('sku')
    .trim()
    .notEmpty()
    .withMessage('SKU is required.')
    .isLength({ min: 2, max: 64 })
    .withMessage('SKU must be between 2 and 64 characters.'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required.')
    .isLength({ min: 2, max: 200 })
    .withMessage('Product name must be between 2 and 200 characters.'),
  body('description')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters.'),
  body('price')
    .isFloat({ gt: 0 })
    .withMessage('Price must be greater than 0.'),
  body('stock_quantity')
    .isInt({ min: 0 })
    .withMessage('Stock quantity must be a non-negative integer.'),
  body('is_active')
    .optional()
    .isBoolean()
    .withMessage('is_active must be a boolean.'),
];

const updateProductValidator = [
  ...idParamValidator,
  body('category_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('category_id must be a positive integer.'),
  body('brand_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('brand_id must be a positive integer.'),
  body('sku')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('SKU cannot be empty.')
    .isLength({ min: 2, max: 64 }),
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Product name cannot be empty.')
    .isLength({ min: 2, max: 200 }),
  body('description')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 2000 }),
  body('price')
    .optional()
    .isFloat({ gt: 0 })
    .withMessage('Price must be greater than 0.'),
  body('stock_quantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock quantity must be a non-negative integer.'),
  body('is_active')
    .optional()
    .isBoolean()
    .withMessage('is_active must be a boolean.'),
];

const productQueryValidator = [
  query('search').optional().trim().isLength({ max: 200 }),
  query('category').optional().isInt({ min: 1 }).withMessage('category filter must be a positive integer.'),
  query('category_id').optional().isInt({ min: 1 }).withMessage('category_id filter must be a positive integer.'),
  query('brand_id').optional().isInt({ min: 1 }).withMessage('brand_id filter must be a positive integer.'),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be >= 0.'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be >= 0.'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100.'),
];

const createCategoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Category name must be between 2 and 100 characters.'),
  body('slug')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Slug must be between 2 and 120 characters.'),
  body('description')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 1000 }),
  body('is_active')
    .optional()
    .isBoolean()
    .withMessage('is_active must be a boolean.'),
];

const updateCategoryValidator = [
  ...idParamValidator,
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Category name cannot be empty.')
    .isLength({ min: 2, max: 100 }),
  body('slug')
    .optional()
    .trim()
    .notEmpty()
    .isLength({ min: 2, max: 120 }),
  body('description')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 1000 }),
  body('is_active')
    .optional()
    .isBoolean()
    .withMessage('is_active must be a boolean.'),
];

module.exports = {
  idParamValidator,
  createProductValidator,
  updateProductValidator,
  productQueryValidator,
  createCategoryValidator,
  updateCategoryValidator,
};
