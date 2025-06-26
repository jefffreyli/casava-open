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
import { Request, Response, NextFunction } from "express";
import logger from "../utils/logger.js";
import { AppError } from "../types/error.types.js";
import { getFirstAppReference, formatFileLineReference } from "../utils/stackTrace.js";

export const errorMiddleware = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const isDevelopment = process.env.NODE_ENV !== "production";

  // Default error values
  const status = (error as AppError).status || 500;
  const message = error.message || "Something went wrong";
  
  // Extract file:line reference
  const fileLineRef = getFirstAppReference(error.stack);
  const fileLineString = fileLineRef ? formatFileLineReference(fileLineRef) : null;

  // Log error for server-side debugging
  if (status >= 500) {
    logger.error(`[${status}] ${error.message}${fileLineString ? ` at ${fileLineString}` : ''}`, {
      stack: error.stack,
      path: req.path,
      method: req.method,
      fileLineRef: fileLineRef || undefined,
    });
  } else {
    logger.warn(`[${status}] ${error.message}${fileLineString ? ` at ${fileLineString}` : ''}`, {
      path: req.path,
      method: req.method,
      fileLineRef: fileLineRef || undefined,
    });
  }

  // Send response to client
  res.status(status).json({
    error: {
      status,
      message,
      ...(isDevelopment && { 
        stack: error.stack,
        fileLineRef: fileLineString,
        location: fileLineRef || undefined
      }),
    },
  });
};
