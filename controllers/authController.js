const authService = require('../services/authService');
const { sendSuccess } = require('../utils/apiResponse');

const register = async (req, res, next) => {
  try {
    const result = await authService.registerCustomer(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Customer account registered successfully.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.loginUser(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login successful.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
};
