/*
 * Custom backend session JWT authentication middleware.
 * ---------------------------------------------------------------------------
 * This middleware validates the signed JWT we issue from /api/auth/session.
 * The token is transported exclusively via a secure, httpOnly cookie named
 * "accessToken" and never exposed to client-side JavaScript.
 *
 * 1.  Reads JWT from the accessToken cookie
 * 2.  Verifies it with the HS256 secret defined in process.env.JWT_SECRET
 * 3.  Attaches a minimal user object to req for downstream handlers
 * 4.  If verification fails, clears the cookie and responds 401
 * ---------------------------------------------------------------------------
 */

import { Request, Response, NextFunction } from "express";
import { jwtVerify } from "jose";
import logger from "../utils/logger.js";

const JWT_SECRET = process.env.BACKEND_JWT_SECRET;

if (!JWT_SECRET) {
  logger.error("[AuthMiddleware] Missing JWT_SECRET – aborting start-up");
  process.exit(1);
}

// Pre-encode once – jwtVerify expects a Uint8Array
const secretKey = new TextEncoder().encode(JWT_SECRET);

export async function authenticateTokenMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const token = req.cookies?.accessToken;

  if (!token) {
    logger.debug("[AuthMiddleware] No accessToken cookie found");
    return res
      .status(401)
      .json({ message: "Authentication required: No session token." });
  }

  try {
    const { payload } = await jwtVerify(token, secretKey);

    // We expect these custom claims – see /api/auth/session implementation
    req.user = {
      id: payload.userId as string,
      email: payload.email as string,
      name: payload.name as string,
      role: (payload.role as string) || null,
    };

    logger.debug(
      `[AuthMiddleware] User ${req.user.id} authenticated via custom JWT.`
    );
    return next();
  } catch (error) {
    logger.warn("[AuthMiddleware] JWT verification failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    // Clear the invalid cookie so the client can establish a new session
    res.cookie("accessToken", "", { expires: new Date(0), path: "/" });
    return res
      .status(401)
      .json({ message: "Invalid or expired session token." });
  }
} 