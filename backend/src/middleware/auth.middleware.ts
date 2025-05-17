// backend/src/middleware/auth.middleware.ts
import { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";
import logger from "../utils/logger.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role?: string;
        jti?: string;
        exp?: number;
        email?: string; // Added email as per auth.routes.ts /me
        name?: string; // Added name as per auth.routes.ts /me
      };
    }
  }
}

const ACCESS_TOKEN_COOKIE_MAX_AGE_MS =
  parseInt(
    process.env.ACCESS_TOKEN_EXPIRY_MINUTES ||
      (parseInt(process.env.ACCESS_TOKEN_EXPIRY || "900", 10) / 60).toString(),
    10
  ) *
  60 *
  1000;
const REFRESH_TOKEN_COOKIE_MAX_AGE_MS =
  parseInt(process.env.REFRESH_TOKEN_EXPIRY_DAYS || "7", 10) *
  24 *
  60 *
  60 *
  1000;

export const authenticateTokenMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const path = req.path;
  logger.debug(`[AuthMiddleware] Attempting authentication for path: ${path}`);
  let accessToken = req.cookies.accessToken;
  const isProduction = process.env.NODE_ENV === "production";

  if (!accessToken) {
    logger.info(
      `[AuthMiddleware] No access token found in cookies for path: ${path}. Checking for refresh token.`
    );
    const clientRefreshToken = req.cookies.refreshToken;
    if (clientRefreshToken) {
      logger.debug(
        `[AuthMiddleware] Refresh token found. Attempting to refresh access token for path: ${path}.`
      );
      try {
        const newTokens = await authService.refreshAccessToken(
          clientRefreshToken
        );
        logger.info(
          `[AuthMiddleware] Access token refreshed successfully for path: ${path}.`
        );

        res.cookie("accessToken", newTokens.accessToken, {
          httpOnly: true,
          secure: isProduction,
          sameSite: isProduction ? "none" : "lax", // Corrected to lowercase "none"
          maxAge: ACCESS_TOKEN_COOKIE_MAX_AGE_MS,
          path: "/",
        });
        res.cookie("refreshToken", newTokens.refreshToken, {
          httpOnly: true,
          secure: isProduction,
          sameSite: isProduction ? "none" : "lax", // Corrected to lowercase "none"
          maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE_MS,
          path: "/", // <<<< CHANGED TO "/"
        });
        logger.debug(
          `[AuthMiddleware] New token cookies set after refresh. RefreshToken Path: /, SameSite: ${
            isProduction ? "none" : "lax"
          }, Secure: ${isProduction}`
        );
        accessToken = newTokens.accessToken; // Use the new access token for the current request
      } catch (refreshError: any) {
        logger.warn(
          `[AuthMiddleware] Token refresh failed for path: ${path}. Error: ${refreshError.message}`
        );
        // Clear potentially invalid cookies
        res.clearCookie("accessToken", { path: "/" });
        res.clearCookie("refreshToken", { path: "/" }); // <<<< CHANGED TO "/"
        logger.debug(
          `[AuthMiddleware] Cookies cleared due to refresh failure for path: ${path}.`
        );
        return res.status(401).json({
          message: "Session expired or invalid. Please log in again.",
        });
      }
    } else {
      logger.info(
        `[AuthMiddleware] No access token and no refresh token for path: ${path}. Unauthorized.`
      );
      return res
        .status(401)
        .json({ message: "Authentication required: No token provided." });
    }
  }

  try {
    const payload = await authService.verifyToken(accessToken);
    if (payload && payload.userId && payload.jti && payload.exp) {
      if (await authService.isTokenBlacklisted(payload.jti)) {
        logger.warn(
          `[AuthMiddleware] Access token JTI ${payload.jti} is blacklisted for user ${payload.userId}. Path: ${path}.`
        );
        res.clearCookie("accessToken", { path: "/" });
        res.clearCookie("refreshToken", { path: "/" }); // <<<< CHANGED TO "/"
        return res
          .status(401)
          .json({ message: "Token revoked. Please log in again." });
      }
      // Populate req.user with all necessary fields from the token payload
      req.user = {
        id: payload.userId,
        role: payload.role,
        jti: payload.jti,
        exp: payload.exp,
        email: payload.email || undefined,
        name: payload.name || undefined,
      };
      logger.info(
        `[AuthMiddleware] User ${payload.userId} authenticated successfully for path: ${path}.`
      );
      next();
    } else {
      logger.warn(
        `[AuthMiddleware] Token verification returned null or incomplete payload (missing userId, jti, or exp) for path: ${path}. Token: ${accessToken.substring(
          0,
          20
        )}...`
      );
      // Clear potentially invalid cookies if token is bad but not expired/blacklisted yet
      res.clearCookie("accessToken", { path: "/" });
      // Don't clear refreshToken here unless sure it's also compromised, to allow refresh attempt on next try.
      // However, if accessToken is invalid, refresh might be the only way.
      // If this path is hit often, investigate token generation or why verifyToken fails.
      return res
        .status(401)
        .json({ message: "Forbidden: Invalid token payload content." });
    }
  } catch (error: any) {
    logger.error(
      `[AuthMiddleware] Unexpected error during token verification for path: ${path}. Error: ${
        error.message
      }. Token: ${accessToken.substring(0, 20)}...`
    );
    // Clear cookies if token is malformed or causes verification error
    res.clearCookie("accessToken", { path: "/" });
    res.clearCookie("refreshToken", { path: "/" }); // <<<< CHANGED TO "/"
    return res
      .status(401)
      .json({ message: "Forbidden: Invalid or malformed token." });
  }
};
