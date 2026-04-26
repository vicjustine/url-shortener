require('express-async-errors');
require('dotenv').config();
const app = require('./app');
const { connectMongo } = require('./services/database');
const { connectRedis } = require('./services/cache');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;

async function bootstrap() {
  try {
    await connectMongo();
    await connectRedis();

    const server = app.listen(PORT, () => {
      logger.info(`🚀 URL Shortener running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    // Graceful shutdown
    const shutdown = async (signal) => {
      logger.info(`${signal} received — shutting down gracefully`);
      server.close(async () => {
        const { disconnectMongo } = require('./services/database');
        const { disconnectRedis } = require('./services/cache');
        await disconnectMongo();
        await disconnectRedis();
        logger.info('All connections closed. Goodbye.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
