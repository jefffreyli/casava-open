/**
 * Request validation middleware.
 * Validates request bodies, params, and queries against schemas.
 * Prevents invalid data from reaching controllers and services.
 *
 * Usage:
 * - Define validation schemas (using Joi, Zod, etc.)
 * - Create middleware instances for each route
 * - Attach before controller handlers
 */
import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../types/error.types';

// Simple validation schema interface
export interface ValidationSchema {
  validate: (data: any) => { error?: any; value: any };
}

// Validation locations: where to find data to validate
type ValidationLocation = 'body' | 'params' | 'query';

/**
 * Create a validation middleware using a schema
 * @param schema Validation schema (e.g., Joi schema)
 * @param location Where to find data to validate
 */
export const validateRequest = (
  schema: ValidationSchema,
  location: ValidationLocation = 'body'
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const data = req[location];
    const { error, value } = schema.validate(data);

    if (error) {
      // Format validation errors
      const errorDetails: Record<string, string> = {};
      
      error.details?.forEach((detail: any) => {
        const path = detail.path.join('.');
        errorDetails[path] = detail.message;
      });

      return next(new ValidationError('Validation failed', errorDetails));
    }

    // Update request data with validated and sanitized data
    req[location] = value;
    next();
  };
};
