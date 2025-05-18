// backend/src/middleware/auth.middleware.ts
import { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";
import logger from "../utils/logger.js";
import { ForbiddenError, UnauthorizedError } from "../types/error.types.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role?: string;
        jti?: string;
        exp?: number;
        email?: string;
        name?: string;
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
  const clientRefreshToken = req.cookies.refreshToken;
  const isProduction = process.env.NODE_ENV === "production";

  if (!accessToken) {
    logger.info(
      `[AuthMiddleware] No access token in cookies for path: ${path}.`
    );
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
          sameSite: isProduction ? "none" : "lax",
          maxAge: ACCESS_TOKEN_COOKIE_MAX_AGE_MS,
          path: "/",
        });
        res.cookie("refreshToken", newTokens.refreshToken, {
          httpOnly: true,
          secure: isProduction,
          sameSite: isProduction ? "none" : "lax",
          maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE_MS,
          path: "/",
        });
        logger.debug(
          `[AuthMiddleware] New token cookies set after refresh. Path: /`
        );
        accessToken = newTokens.accessToken; // Use the new access token
      } catch (refreshError: any) {
        logger.warn(
          `[AuthMiddleware] Token refresh failed for path: ${path}. Error: ${refreshError.message}`
        );
        res.clearCookie("accessToken", {
          path: "/",
          httpOnly: true,
          secure: isProduction,
          sameSite: isProduction ? "none" : "lax",
        });
        res.clearCookie("refreshToken", {
          path: "/",
          httpOnly: true,
          secure: isProduction,
          sameSite: isProduction ? "none" : "lax",
        });
        logger.debug(
          `[AuthMiddleware] Cookies cleared due to refresh failure for path: ${path}.`
        );
        // Do not call next() with error if you want to allow public access for some routes later,
        // instead, let routes that require auth check req.user. For API routes, this is fine.
        return next(
          new UnauthorizedError(
            "Session expired or invalid. Please log in again."
          )
        );
      }
    } else {
      logger.info(
        `[AuthMiddleware] No access token and no refresh token for path: ${path}. Unauthorized.`
      );
      return next(
        new UnauthorizedError("Authentication required: No token provided.")
      );
    }
  }

  // If we now have an accessToken (either original or refreshed)
  if (accessToken) {
    try {
      // Step 1: Preliminary check if JTI is blacklisted *before* full verification if possible
      // This requires a way to peek into the JWT to get JTI without full verification, or a different flow.
      // For simplicity with 'jose', full verification often happens first.
      // The key change is ensuring blacklist check is definitively before allowing `next()`.

      const payload = await authService.verifyToken(accessToken); // This verifies signature, expiry, issuer, audience

      if (payload && payload.userId && payload.jti && payload.exp) {
        // Step 2: NOW check blacklist *immediately* after successful verification
        if (await authService.isTokenBlacklisted(payload.jti)) {
          logger.warn(
            `[AuthMiddleware] Access token JTI ${payload.jti} is blacklisted for user ${payload.userId}. Path: ${path}.`
          );
          res.clearCookie("accessToken", {
            path: "/",
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax",
          });
          res.clearCookie("refreshToken", {
            path: "/",
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax",
          });
          return next(
            new ForbiddenError("Token revoked. Please log in again.")
          );
        }

        // Step 3: Token is valid and not blacklisted, populate req.user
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
        // This case means verifyToken returned null or an incomplete payload,
        // which implies the token was invalid (expired, bad signature, wrong issuer/audience).
        logger.warn(
          `[AuthMiddleware] Token verification returned null or incomplete payload for path: ${path}.`
        );
        res.clearCookie("accessToken", {
          path: "/",
          httpOnly: true,
          secure: isProduction,
          sameSite: isProduction ? "none" : "lax",
        });
        // Don't necessarily clear refresh token if access token alone was bad, allow another refresh attempt.
        // However, if verifyToken itself fails, the token is structurally bad.
        return next(new ForbiddenError("Forbidden: Invalid token."));
      }
    } catch (error: any) {
      // This catch block handles errors from authService.verifyToken (e.g., JWTExpired, JWSSignatureVerificationFailed)
      logger.warn(
        `[AuthMiddleware] Token verification threw an error for path: ${path}. Error: ${error.message}`
      );
      res.clearCookie("accessToken", {
        path: "/",
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
      });
      // Depending on the error, you might also clear the refresh token.
      // For example, if the error indicates a signature issue, the token is clearly tampered with.
      if (error.code === "ERR_JWT_EXPIRED") {
        // If only expired, a refresh might still be possible if refresh token is valid.
        // The logic at the start of the middleware handles this refresh attempt.
        // If that refresh also fails, then it becomes an UnauthorizedError.
        // So, if verifyToken fails due to expiry, and refresh was already attempted or not possible, then it's an auth failure.
        // For now, if it reaches here, it means the token is problematic beyond just needing a refresh.
        return next(
          new ForbiddenError(
            error.message || "Forbidden: Token processing error."
          )
        );
      }
      return next(
        new ForbiddenError(
          error.message || "Forbidden: Invalid or malformed token."
        )
      );
    }
  } else {
    // This case should ideally be caught by the initial !accessToken check,
    // but as a fallback if accessToken becomes null after a failed refresh that didn't exit.
    logger.info(
      `[AuthMiddleware] Reached end with no valid accessToken after checks for path: ${path}.`
    );
    return next(new UnauthorizedError("Authentication required."));
  }
};
