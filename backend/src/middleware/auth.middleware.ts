import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import logger from "../utils/logger";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email?: string }; // CUID from token.sub
    }
  }
}

const NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET;
const NEXTAUTH_SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "__Host-authjs.session-token",
  "next-auth.session-token", // Older NextAuth v4
  "__Secure-next-auth.session-token",
];

export const authenticateToken = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let token: string | null = null;

  if (req.cookies) {
    for (const cookieName of NEXTAUTH_SESSION_COOKIE_NAMES) {
      if (req.cookies[cookieName]) {
        token = req.cookies[cookieName];
        logger.info(`Token found in cookie: ${cookieName}`);
        break;
      }
    }
  }

  if (!token) {
    const authHeader = req.headers["authorization"];
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
      logger.info("Token found in Authorization header (fallback).");
    }
  }

  if (!token) {
    logger.warn(
      "Authentication token missing from cookies and Authorization header."
    );
    return res.status(401).json({ error: "Authentication token required" });
  }

  if (!NEXTAUTH_SECRET) {
    logger.error("NEXTAUTH_SECRET is not configured on the server.");
    return res
      .status(500)
      .json({ error: "Server configuration error: Auth secret missing" });
  }

  try {
    const decoded = jwt.verify(token, NEXTAUTH_SECRET) as jwt.JwtPayload;

    if (!decoded || !decoded.sub) {
      logger.warn(
        "Token successfully verified but does not contain user CUID (sub)",
        { decoded_payload: decoded }
      );
      return res
        .status(403)
        .json({ error: "Token malformed (missing user identifier)" });
    }

    req.user = { id: decoded.sub, email: decoded.email as string | undefined };
    logger.info(
      `User authenticated via token: ${req.user.id} (Email: ${
        req.user.email || "N/A"
      })`
    );
    next();
  } catch (err: any) {
    logger.warn(
      `Invalid or expired token. Type: ${err.name}, Message: ${err.message}`
    );
    if (err.name === "JsonWebTokenError") {
      return res.status(403).json({ error: `Token error: ${err.message}` });
    } else if (err.name === "TokenExpiredError") {
      return res.status(403).json({ error: "Token expired" });
    }
    return res.status(403).json({ error: "Invalid token" });
  }
};
