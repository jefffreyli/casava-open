import { Request, Response, NextFunction } from "express";
import logger from "../utils/logger.js";
import { createRemoteJWKSet, jwtVerify, JWTPayload } from "jose";

// The JWKS URL is provided by Neon (Stack Auth). Ensure this env var is set.
const JWKS_URL = process.env.NEON_JWKS_URL || process.env.JWKS_URI || process.env.JWKS_URL;

if (!JWKS_URL) {
  logger.error("[NeonAuthMiddleware] Missing NEON_JWKS_URL environment variable. Unable to start.");
  // Fail fast – authentication cannot proceed without a JWKS.
  process.exit(1);
}

// Remote JWK Set – jose caches keys internally with algorithm-appropriate TTL.
const jwks = createRemoteJWKSet(new URL(JWKS_URL));

// Utility type guard for standardised Express user shape
interface NeonTokenClaims extends JWTPayload {
  sub: string; // user identifier from Neon
  email?: string;
  role?: string;
  name?: string;
}

/**
 * verifyNeonTokenMiddleware
 * -------------------------------------
 * Replaces custom JWT + refresh-token logic. Accepts a Bearer token from
 *   `Authorization` header *or* `accessToken` cookie. Verifies against Neon's
 *   JWKS and populates `req.user` with safe, typed claims.
 */
export const verifyNeonTokenMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const bearer = req.headers["authorization"] as string | undefined;
  const cookieToken = req.cookies?.accessToken as string | undefined;

  let token: string | undefined;
  if (bearer?.startsWith("Bearer ")) {
    token = bearer.slice(7).trim();
  } else if (cookieToken) {
    token = cookieToken;
  }

  if (!token) {
    logger.debug("[NeonAuthMiddleware] No token provided");
    res.status(401).json({ message: "Authentication required – no token." });
    return;
  }

  try {
    const { payload } = await jwtVerify<NeonTokenClaims>(token, jwks, {
      algorithms: ["RS256", "ES256"], // Neon typically uses RS256
    });

    if (!payload.sub) {
      throw new Error("Token missing subject (sub) claim");
    }

    // Attach limited user object to request
    req.user = {
      id: payload.sub,
      email: payload.email ?? null,
      role: payload.role ?? null,
      name: payload.name ?? null,
      jti: payload.jti,
      exp: payload.exp,
    };
    logger.debug(`[NeonAuthMiddleware] Authenticated ${payload.sub}`);
    next();
  } catch (err) {
    logger.warn("[NeonAuthMiddleware] Token verification failed", {
      message: err instanceof Error ? err.message : String(err),
    });
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const authenticateTokenMiddleware = verifyNeonTokenMiddleware; 