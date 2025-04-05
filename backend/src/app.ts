/**
 * Express application configuration.
 * Sets up middleware, routes, and error handlers.
 * Separates app setup from server initialization for better testability.
 *
 * Includes:
 * - Middleware registration (CORS, body parsing, logging)
 * - Route registration
 * - Error handling middleware
 * - Application-level settings
 */
import express from 'express';
import routes from './routes';
import { errorMiddleware } from './middleware/error.middleware';
// import { corsMiddleware } from './middleware/cors.middleware';
import logger from './utils/logger';
import cors from 'cors';

// Create Express application
const app = express();

// Apply custom CORS middleware FIRST, before any other middleware
// app.use(corsMiddleware);
app.use(cors())

// Middleware setup
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Register routes
app.use('/api', routes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Error handling middleware (must be last)
app.use(errorMiddleware);

export default app;
