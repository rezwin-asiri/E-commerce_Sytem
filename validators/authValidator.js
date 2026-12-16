const { body, param } = require('express-validator');

const registerValidator = [
  body('first_name')
    .trim()
    .notEmpty()
    .withMessage('First name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('First name must be between 2 and 100 characters.'),
  body('last_name')
    .trim()
    .notEmpty()
    .withMessage('Last name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Last name must be between 2 and 100 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .notEmpty()
    .withMessage('Password is required.')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be between 8 and 128 characters.')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one letter and one number.'),
  body('phone')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ min: 7, max: 30 })
    .withMessage('Phone number must be between 7 and 30 characters.'),
];

const loginValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .notEmpty()
    .withMessage('Password is required.'),
];

const updateProfileValidator = [
  body('first_name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('First name cannot be empty.')
    .isLength({ min: 2, max: 100 })
    .withMessage('First name must be between 2 and 100 characters.'),
  body('last_name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Last name cannot be empty.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Last name must be between 2 and 100 characters.'),
  body('phone')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ min: 7, max: 30 })
    .withMessage('Phone number must be between 7 and 30 characters.'),
];

const createAddressValidator = [
  body('recipient_name')
    .trim()
    .notEmpty()
    .withMessage('Recipient name is required.')
    .isLength({ min: 2, max: 150 })
    .withMessage('Recipient name must be between 2 and 150 characters.'),
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required.')
    .isLength({ min: 7, max: 30 })
    .withMessage('Phone number must be between 7 and 30 characters.'),
  body('street_address')
    .trim()
    .notEmpty()
    .withMessage('Street address is required.')
    .isLength({ min: 3, max: 255 })
    .withMessage('Street address must be between 3 and 255 characters.'),
  body('barangay')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Barangay cannot exceed 120 characters.'),
  body('city')
    .trim()
    .notEmpty()
    .withMessage('City is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('City must be between 2 and 120 characters.'),
  body('province')
    .trim()
    .notEmpty()
    .withMessage('Province is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Province must be between 2 and 120 characters.'),
  body('region')
    .trim()
    .notEmpty()
    .withMessage('Region is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Region must be between 2 and 120 characters.'),
  body('postal_code')
    .trim()
    .notEmpty()
    .withMessage('Postal code is required.')
    .isLength({ min: 3, max: 20 })
    .withMessage('Postal code must be between 3 and 20 characters.'),
  body('is_default')
    .optional()
    .isBoolean()
    .withMessage('is_default must be a boolean.'),
];

const updateAddressValidator = [
  param('id').isInt({ min: 1 }).withMessage('Address ID must be a positive integer.'),
  body('recipient_name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Recipient name cannot be empty.')
    .isLength({ min: 2, max: 150 }),
  body('phone')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Phone cannot be empty.')
    .isLength({ min: 7, max: 30 }),
  body('street_address')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Street address cannot be empty.')
    .isLength({ min: 3, max: 255 }),
  body('barangay')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 120 }),
  body('city')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('City cannot be empty.')
    .isLength({ min: 2, max: 120 }),
  body('province')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Province cannot be empty.')
    .isLength({ min: 2, max: 120 }),
  body('region')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Region cannot be empty.')
    .isLength({ min: 2, max: 120 }),
  body('postal_code')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Postal code cannot be empty.')
    .isLength({ min: 3, max: 20 }),
  body('is_default')
    .optional()
    .isBoolean()
    .withMessage('is_default must be a boolean.'),
];

const addressIdParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('Address ID must be a positive integer.'),
];

module.exports = {
  registerValidator,
  loginValidator,
  updateProfileValidator,
  createAddressValidator,
  updateAddressValidator,
  addressIdParamValidator,
};
