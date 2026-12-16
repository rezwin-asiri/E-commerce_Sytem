const { validationResult } = require('express-validator');
const { AppError } = require('../utils/apiResponse');

const validateRequest = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const formattedErrors = result.array().map((err) => ({
    field: err.path || err.param,
    message: err.msg,
  }));

  return next(new AppError('Validation failed.', 400, formattedErrors));
};

module.exports = {
  validateRequest,
};
