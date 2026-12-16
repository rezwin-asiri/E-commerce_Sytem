const isSilent = () => process.env.NODE_ENV === 'test' && process.env.TEST_LOGS !== 'true';

const formatErrorDetails = (error) => {
  if (!error) {
    return { message: 'Unknown error', code: 'UNKNOWN' };
  }

  let message = error.message || '';
  if (!message && Array.isArray(error.errors) && error.errors.length > 0) {
    message = error.errors.map((e) => e.message || e.code).filter(Boolean).join('; ');
  }
  if (error.code === 'ECONNREFUSED') {
    const host = process.env.DB_HOST || 'localhost';
    const port = process.env.DB_PORT || '3306';
    message = `Cannot connect to MySQL at ${host}:${port} (ECONNREFUSED). Ensure MySQL 8.0 is running and .env DB_* credentials are configured.`;
  }

  return {
    message: message || error.name || 'Unexpected error',
    code: error.code || 'UNKNOWN',
  };
};

const formatLog = (level, message, meta) => {
  const timestamp = new Date().toISOString();
  const base = `[${timestamp}] [${level}] ${message}`;
  if (meta !== undefined) {
    return `${base} ${typeof meta === 'string' ? meta : JSON.stringify(meta)}`;
  }
  return base;
};

const logger = {
  info(message, meta) {
    if (!isSilent()) {
      console.log(formatLog('INFO', message, meta));
    }
  },
  warn(message, meta) {
    if (!isSilent()) {
      console.warn(formatLog('WARN', message, meta));
    }
  },
  error(message, meta) {
    if (!isSilent()) {
      console.error(formatLog('ERROR', message, meta));
    }
  },
  formatErrorDetails,
};

module.exports = logger;
