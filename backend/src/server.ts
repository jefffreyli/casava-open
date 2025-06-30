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
import dotenv from "dotenv";
import app from "./app.js";
import logger from "./utils/logger.js";
import { embeddingService } from "./services/embedding.service.js";
import { hourlyFeedCheckJob } from "./cron/index.js";

// TO DEBUG, IF FAILING START, RUN
// yarn tsc --noEmit

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3001;

const startServer = async () => {
  try {
    // Initialize pgvector embedding service
    await embeddingService.initialize();
    logger.info('Embedding service initialized successfully');

    // Start the server
    const server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      
      // Start cron jobs after server is fully initialized
      try {
        hourlyFeedCheckJob.start();
        logger.info('[Server] Cron jobs started successfully');
      } catch (error) {
        logger.error('[Server] Failed to start cron jobs:', error);
      }
    });

    // Handle graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`${signal} received. Shutting down gracefully...`);
      server.close(() => {
        logger.info("HTTP server closed");
        process.exit(0);
      });
    };

    // Process termination signals
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));

    // Unhandled rejection handler
    process.on("unhandledRejection", (reason, promise) => {
      logger.error("Unhandled Rejection", {
        reason: reason instanceof Error ? reason.message : String(reason),
        stack: reason instanceof Error ? reason.stack : undefined,
        promiseInfo: String(promise)
      });
    });
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
