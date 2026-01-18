const app = require('./app');
const { connectDB } = require('./db');
const config = require('./config');
const logger = require('./utils/logger');

const startServer = async () => {
  try {
    await connectDB();

    // Set up database tables if they don't exist (dev mode only)
    if (config.nodeEnv === 'development') {
      try {
        const { query } = require('./db');
        await query('SELECT 1 FROM events LIMIT 1');
        logger.info('Database is ready');
      } catch (error) {
        logger.info('Setting up database tables...');
        const { initDB } = require('./db/init');
        await initDB();
        logger.info('Database setup complete');
      }
    }

    const server = app.listen(config.port, () => {
      logger.info(`Server started on port ${config.port}`);
    });

    // Clean shutdown when we get a termination signal
    process.on('SIGTERM', async () => {
      logger.info('Shutting down...');
      server.close(() => {
        logger.info('Server stopped');
        process.exit(0);
      });
    });
  } catch (error) {
    logger.error('Could not start server:', error);
    process.exit(1);
  }
};

startServer();
