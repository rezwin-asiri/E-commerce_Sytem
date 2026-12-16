const express = require('express');
const categoryController = require('../controllers/categoryController');
const { authenticate, optionalAuthenticate } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validationMiddleware');
const {
  idParamValidator,
  createCategoryValidator,
  updateCategoryValidator,
} = require('../validators/productValidator');

const router = express.Router();

router.get('/', optionalAuthenticate, categoryController.getAllCategories);
router.get('/:id', optionalAuthenticate, idParamValidator, validateRequest, categoryController.getCategoryById);

router.post(
  '/',
  authenticate,
  authorizeRoles('admin'),
  createCategoryValidator,
  validateRequest,
  categoryController.createCategory
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('admin'),
  updateCategoryValidator,
  validateRequest,
  categoryController.updateCategory
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('admin'),
  idParamValidator,
  validateRequest,
  categoryController.deleteCategory
);

module.exports = router;
