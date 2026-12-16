const express = require('express');
const customerController = require('../controllers/customerController');
const { authenticate } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validationMiddleware');
const {
  updateProfileValidator,
  createAddressValidator,
  updateAddressValidator,
  addressIdParamValidator,
} = require('../validators/authValidator');

const router = express.Router();

router.use(authenticate);

router.get('/profile', customerController.getProfile);
router.put('/profile', updateProfileValidator, validateRequest, customerController.updateProfile);

router.get('/addresses', customerController.getAddresses);
router.post('/addresses', createAddressValidator, validateRequest, customerController.createAddress);
router.put('/addresses/:id', updateAddressValidator, validateRequest, customerController.updateAddress);
router.delete('/addresses/:id', addressIdParamValidator, validateRequest, customerController.deleteAddress);

module.exports = router;
