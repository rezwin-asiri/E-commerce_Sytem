const express = require('express');
const productController = require('../controllers/productController');
const { authenticate, optionalAuthenticate } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validationMiddleware');
const {
  idParamValidator,
  createProductValidator,
  updateProductValidator,
  productQueryValidator,
} = require('../validators/productValidator');

const router = express.Router();

router.get('/', optionalAuthenticate, productQueryValidator, validateRequest, productController.getAllProducts);
router.get('/:id', optionalAuthenticate, idParamValidator, validateRequest, productController.getProductById);

router.post(
  '/',
  authenticate,
  authorizeRoles('admin'),
  createProductValidator,
  validateRequest,
  productController.createProduct
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('admin'),
  updateProductValidator,
  validateRequest,
  productController.updateProduct
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('admin'),
  idParamValidator,
  validateRequest,
  productController.deleteProduct
);

module.exports = router;
