/**
 * CORS Middleware
 * Sets up Cross-Origin Resource Sharing (CORS) headers to allow frontend access to API
 */
import { Request, Response, NextFunction, RequestHandler } from "express";

// Explicitly define the middleware as RequestHandler type
export const corsMiddleware: RequestHandler = (req, res, next) => {
  // Set CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  );

  // Handle preflight OPTIONS requests
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Max-Age", "86400"); // 24 hours
    res.status(204).end();
    return;
  }

  next();
};
