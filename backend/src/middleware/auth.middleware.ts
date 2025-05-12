// backend/src/middleware/auth.middleware.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import logger from "../utils/logger";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email?: string };
    }
  }
}

const NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET;

// **IMPORTANT**: After a successful sign-in (user appears in DB),
// inspect your browser's cookies for http://localhost:3000 (frontend domain).
// Find the exact name NextAuth is using for its session cookie.
// For NextAuth.js v5 (@auth/core), it's usually 'authjs.session-token'.
// Update EXACT_NEXTAUTH_SESSION_COOKIE_NAME if it's different.
const EXACT_NEXTAUTH_SESSION_COOKIE_NAME = "authjs.session-token";

// Fallback list, in case the primary name isn't found or for different environments/setups.
const FALLBACK_NEXTAUTH_COOKIE_NAMES = [
  "__Secure-authjs.session-token", // If served over HTTPS with Secure attribute
  "__Host-authjs.session-token", // If HTTPS + other strict conditions
  "next-auth.session-token", // Older NextAuth v4 name
  "__Secure-next-auth.session-token", // Older v4 name with Secure attribute
];

export const authenticateToken = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  logger.error(
    "!!!!!!!!!!!!!!!!!!!!!!!! AUTH MIDDLEWARE HAS BEEN HIT !!!!!!!!!!!!!!!!!!!!!!!!"
  );
  let token: string | undefined = undefined;

  // Log all cookies received by the backend for this request
  logger.debug(
    `[AUTH MIDDLEWARE] Path: ${req.path}, All Request Cookies:`,
    JSON.stringify(req.cookies, null, 2)
  );

  if (req.cookies) {
    // 1. Try the exact, most likely current NextAuth.js v5 cookie name
    if (req.cookies[EXACT_NEXTAUTH_SESSION_COOKIE_NAME]) {
      token = req.cookies[EXACT_NEXTAUTH_SESSION_COOKIE_NAME];
      if (typeof token === "string" && token.trim() !== "") {
        logger.info(
          `[AUTH MIDDLEWARE] Token found with exact name: '${EXACT_NEXTAUTH_SESSION_COOKIE_NAME}'. Value (start): ${token.substring(
            0,
            30
          )}...`
        );
      } else {
        logger.warn(
          `[AUTH MIDDLEWARE] Cookie '${EXACT_NEXTAUTH_SESSION_COOKIE_NAME}' found but is empty or not a string. Value:`,
          token
        );
        token = undefined; // Treat as not found
      }
    }

    // 2. If not found with the exact name, iterate through fallbacks
    if (!token) {
      logger.info(
        `[AUTH MIDDLEWARE] Exact cookie '${EXACT_NEXTAUTH_SESSION_COOKIE_NAME}' not found or invalid. Checking fallbacks.`
      );
      for (const cookieName of FALLBACK_NEXTAUTH_COOKIE_NAMES) {
        if (req.cookies[cookieName]) {
          const fallbackToken = req.cookies[cookieName];
          if (
            typeof fallbackToken === "string" &&
            fallbackToken.trim() !== ""
          ) {
            token = fallbackToken;
            logger.info(
              `[AUTH MIDDLEWARE] Token found with fallback name: '${cookieName}'. Value (start): ${token.substring(
                0,
                30
              )}...`
            );
            break; // Found a token, stop searching
          } else {
            logger.warn(
              `[AUTH MIDDLEWARE] Fallback cookie '${cookieName}' found but is empty or not a string. Value:`,
              fallbackToken
            );
          }
        }
      }
    }
  } else {
    logger.warn(
      "[AUTH MIDDLEWARE] req.cookies object is undefined. Is cookie-parser middleware missing or not running before this?"
    );
  }

  // 3. Fallback to Authorization header (optional, useful for non-browser clients)
  if (!token) {
    const authHeader = req.headers["authorization"];
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const bearerToken = authHeader.split(" ")[1];
      if (typeof bearerToken === "string" && bearerToken.trim() !== "") {
        token = bearerToken;
        logger.info(
          `[AUTH MIDDLEWARE] Token found in Authorization header. Value (start): ${token.substring(
            0,
            30
          )}...`
        );
      } else {
        logger.warn(
          "[AUTH MIDDLEWARE] Authorization header found but token is empty or not a string."
        );
      }
    }
  }

  if (!token) {
    logger.warn(
      "[AUTH MIDDLEWARE] Authentication token ultimately not found in cookies or Authorization header."
    );
    return res.status(401).json({ error: "Authentication token required" });
  }

  if (!NEXTAUTH_SECRET) {
    logger.error(
      "[AUTH MIDDLEWARE] NEXTAUTH_SECRET is not configured on the server."
    );
    return res
      .status(500)
      .json({ error: "Server configuration error: Auth secret missing" });
  }

  try {
    logger.debug(
      `[AUTH MIDDLEWARE] Attempting to verify token (start): ${token.substring(
        0,
        30
      )}...`
    );
    const decoded = jwt.verify(token, NEXTAUTH_SECRET) as jwt.JwtPayload;

    if (!decoded || !decoded.sub) {
      logger.warn(
        "[AUTH MIDDLEWARE] Token successfully verified but does not contain user CUID (sub)",
        { decoded_payload: decoded }
      );
      return res
        .status(403)
        .json({ error: "Token malformed (missing user identifier)" });
    }

    req.user = { id: decoded.sub, email: decoded.email as string | undefined };
    logger.info(
      `[AUTH MIDDLEWARE] User authenticated: ${req.user.id} (Email: ${
        req.user.email || "N/A"
      })`
    );
    next();
  } catch (err: any) {
    // Log the actual token that caused the error for deeper inspection
    logger.warn(
      `[AUTH MIDDLEWARE] Token verification error. Offending token (start): ${token.substring(
        0,
        30
      )}... Error Type: ${err.name}, Message: ${err.message}`
    );
    if (err.name === "JsonWebTokenError") {
      // This covers 'jwt malformed', 'invalid signature', etc.
      return res.status(403).json({ error: `Token error: ${err.message}` });
    } else if (err.name === "TokenExpiredError") {
      return res.status(403).json({ error: "Token expired" });
    }
    // Catch-all for other verification errors
    return res.status(403).json({ error: "Invalid token" });
  }
};
