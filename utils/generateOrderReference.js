const crypto = require('crypto');

const formatDatePart = (date = new Date()) => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
};

const generateOrderReference = (prefix = 'ORD') => {
  const datePart = formatDatePart();
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
};

const generatePaymentReference = (prefix = 'PAY') => {
  const datePart = formatDatePart();
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
};

module.exports = {
  generateOrderReference,
  generatePaymentReference,
};
