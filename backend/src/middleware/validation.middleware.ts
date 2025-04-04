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
