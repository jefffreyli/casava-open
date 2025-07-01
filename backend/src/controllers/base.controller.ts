import { Request, Response } from "express";
import logger from "../utils/logger.js";

/**
 * Custom error types for better error handling
 */
export class AuthenticationError extends Error {
  constructor(message: string = "User not authenticated") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

/**
 * Base controller class that provides common functionality for all controllers
 */
export abstract class BaseController {
  /**
   * Extract and validate authenticated user ID from request
   */
  protected getUserId(req: Request): string {
    const userId = req.user?.id;
    if (!userId) {
      throw new AuthenticationError();
    }
    return userId;
  }

  /**
   * Validate required request body fields
   */
  protected validateRequiredFields(body: any, fields: string[]): void {
    for (const field of fields) {
      if (!body[field]) {
        throw new ValidationError(`${field} is required`);
      }
    }
  }

  /**
   * Validate array field in request body
   */
  protected validateArrayField(
    body: any,
    fieldName: string,
    maxLength?: number
  ): any[] {
    const field = body[fieldName];
    if (!field || !Array.isArray(field)) {
      throw new ValidationError(`${fieldName} array is required`);
    }
    if (field.length === 0) {
      throw new ValidationError(`${fieldName} cannot be empty`);
    }
    if (maxLength && field.length > maxLength) {
      throw new ValidationError(
        `${fieldName} cannot exceed ${maxLength} items`
      );
    }
    return field;
  }

  /**
   * Standard error response handler
   */
  protected handleError(
    error: unknown,
    res: Response,
    operation: string,
    defaultMessage: string = "Internal server error"
  ): void {
    logger.error(`Error in ${operation}:`, error);

    if (error instanceof AuthenticationError) {
      res.status(401).json({ message: error.message });
      return;
    }

    if (error instanceof ValidationError) {
      res.status(400).json({ message: error.message });
      return;
    }

    if (error instanceof NotFoundError) {
      res.status(404).json({ message: error.message });
      return;
    }

    // Handle Prisma errors
    if (error && typeof error === "object" && "code" in error) {
      const prismaError = error as { code: string; message?: string };
      if (prismaError.code === "P2025") {
        res.status(404).json({ message: "Resource not found" });
        return;
      }
      if (prismaError.code === "P2002") {
        res.status(409).json({ message: "Resource already exists" });
        return;
      }
    }

    res.status(500).json({ message: defaultMessage });
  }

  /**
   * Standard success response helper
   */
  protected sendSuccess(
    res: Response,
    data: any,
    message?: string,
    statusCode: number = 200
  ): void {
    const response: any = { success: true, ...data };
    if (message) {
      response.message = message;
    }
    res.status(statusCode).json(response);
  }

  /**
   * Async wrapper that handles errors automatically
   */
  protected asyncHandler(
    fn: (req: Request, res: Response) => Promise<void>,
    operation: string
  ) {
    return async (req: Request, res: Response): Promise<void> => {
      try {
        await fn(req, res);
      } catch (error) {
        this.handleError(error, res, operation);
      }
    };
  }
}