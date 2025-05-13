import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import logger from "../utils/logger";

const BACKEND_JWT_SECRET = process.env.BACKEND_JWT_SECRET;
const BACKEND_JWT_ISSUER = process.env.BACKEND_JWT_ISSUER;
const BACKEND_JWT_AUDIENCE = process.env.BACKEND_JWT_AUDIENCE;

// Validate required environment variables
if (!BACKEND_JWT_SECRET || !BACKEND_JWT_ISSUER || !BACKEND_JWT_AUDIENCE) {
  logger.error("Missing required JWT environment variables:", {
    hasSecret: !!BACKEND_JWT_SECRET,
    hasIssuer: !!BACKEND_JWT_ISSUER,
    hasAudience: !!BACKEND_JWT_AUDIENCE,
  });
  process.exit(1);
}

// Extend Express Request type to include backendUser
declare global {
  namespace Express {
    interface Request {
      backendUser?: {
        id: string;
        scope?: string[];
        clientId?: string;
      };
    }
  }
}

export const verifyBackendToken = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      logger.warn("No Bearer token provided in Authorization header");
      res
        .status(401)
        .json({ error: "unauthorized", message: "No token provided" });
      return;
    }

    const token = authHeader.split(" ")[1];

    // Log verification attempt details
    logger.debug("Attempting token verification with:", {
      issuer: BACKEND_JWT_ISSUER,
      audience: BACKEND_JWT_AUDIENCE,
      tokenStart: token.substring(0, 30),
      tokenEnd: token.substring(token.length - 30),
    });

    // Verify token
    jwt.verify(
      token,
      BACKEND_JWT_SECRET,
      {
        audience: BACKEND_JWT_AUDIENCE,
        issuer: BACKEND_JWT_ISSUER,
        algorithms: ["HS256"],
      },
      (err, decoded) => {
        if (err) {
          logger.warn("Token verification failed:", {
            errorName: err.name,
            errorMessage: err.message,
            expectedIssuer: BACKEND_JWT_ISSUER,
            expectedAudience: BACKEND_JWT_AUDIENCE,
            tokenStart: token.substring(0, 30),
            tokenEnd: token.substring(token.length - 30),
          });

          if (err.name === "TokenExpiredError") {
            res
              .status(401)
              .json({ error: "unauthorized", message: "Token expired" });
          } else if (err.name === "JsonWebTokenError") {
            res.status(403).json({
              error: "forbidden",
              message: `Invalid token: ${err.message}`,
            });
          } else {
            res
              .status(403)
              .json({ error: "forbidden", message: "Invalid token" });
          }
          return;
        }

        if (!decoded) {
          logger.warn("Token verification returned no payload");
          res
            .status(403)
            .json({ error: "forbidden", message: "Invalid token payload" });
          return;
        }

        // Cast decoded to JwtPayload and extract user information
        const payload = decoded as JwtPayload;
        const userId = payload.sub;
        const scope = payload.scope as string[] | undefined;
        const clientId = payload.client_id as string | undefined;

        if (!userId) {
          logger.warn("Token payload missing required subject (sub)");
          res
            .status(403)
            .json({ error: "forbidden", message: "Invalid token payload" });
          return;
        }

        logger.info("[Auth Flow] Verified backend token with CUID:", {
          userId,
          scope,
          clientId,
          requestPath: req.path,
          requestMethod: req.method,
        });

        // Attach user information to request
        req.backendUser = {
          id: userId,
          scope,
          clientId,
        };

        logger.info(`Authenticated backend request for user ${userId}`);
        next();
      }
    );
  } catch (error) {
    logger.error("Unexpected error in token verification:", error);
    res.status(500).json({
      error: "internal_server_error",
      message: "Authentication failed",
    });
  }
};
