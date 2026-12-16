const dotenv = require('dotenv');

dotenv.config();

const app = require('./app');
const { testConnections, closePools } = require('./config/database');
const logger = require('./utils/logger');

const PORT = Number(process.env.PORT || 3000);

let server;

const startServer = async () => {
  try {
    const dbStatus = await testConnections();
    logger.info('Database pools verified successfully', dbStatus);

    server = app.listen(PORT, () => {
      logger.info(`E-Commerce Backend API listening on http://localhost:${PORT}`);
      logger.info(`Swagger API Docs available at http://localhost:${PORT}/api-docs`);
    });

    server.on('error', async (error) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${PORT} is already in use. Stop the conflicting process or change PORT in .env.`);
      } else {
        logger.error('HTTP server error', logger.formatErrorDetails(error));
      }
      await closePools();
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start server due to database connection error', logger.formatErrorDetails(error));
    await closePools();
    process.exit(1);
  }
};

const gracefulShutdown = async (signal) => {
  logger.info(`Received ${signal}. Closing HTTP server and database pools...`);
  if (server) {
    server.close(async () => {
      await closePools();
      logger.info('Server and database pools closed cleanly.');
      process.exit(0);
    });
  } else {
    await closePools();
    process.exit(0);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

if (require.main === module) {
  startServer();
}

module.exports = {
  startServer,
  gracefulShutdown,
};
