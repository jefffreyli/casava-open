/**
 * Application entry point.
 * Initializes the Express application and starts the HTTP server.
 * Sets up process error handling and graceful shutdown.
 *
 * Responsibilities:
 * - Load environment variables
 * - Connect to database via Prisma
 * - Start Express server
 * - Handle process signals and uncaught exceptions
 */
import dotenv from 'dotenv';
import app from './app';
import { prisma } from './utils/prisma';
import logger from './utils/logger';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect to the database
    await prisma.$connect();
    logger.info('Connected to database successfully');

    // Start the server
    const server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
    });

    // Handle graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        logger.info('HTTP server closed');
        await prisma.$disconnect();
        logger.info('Database connection closed');
        process.exit(0);
      });
    };

    // Process termination signals
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Unhandled rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
