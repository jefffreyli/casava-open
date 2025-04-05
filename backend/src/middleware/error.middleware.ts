/**
 * Error handling middleware.
 * Catches errors from routes and formats consistent error responses.
 * Provides detailed error information in development, sanitized in production.
 *
 * Features:
 * - HTTP status code mapping
 * - Structured error response format
 * - Environment-specific error detail inclusion
 * - Error logging
 */
import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';
import { AppError } from '../types/error.types';

export const errorMiddleware = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const isDevelopment = process.env.NODE_ENV !== 'production';
  
  // Default error values
  const status = (error as AppError).status || 500;
  const message = error.message || 'Something went wrong';
  
  // Log error for server-side debugging
  if (status >= 500) {
    logger.error(`[${status}] ${error.message}`, { 
      stack: error.stack,
      path: req.path,
      method: req.method,
    });
  } else {
    logger.warn(`[${status}] ${error.message}`, { 
      path: req.path,
      method: req.method,
    });
  }
  
  // Send response to client
  res.status(status).json({
    error: {
      status,
      message,
      ...(isDevelopment && { stack: error.stack }),
    },
  });
};
