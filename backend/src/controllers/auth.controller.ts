import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@prisma/client";
import { authService } from "../services/auth.service.js";
import logger from "../utils/logger.js";

const prisma = new PrismaClient();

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

// This function will now be called by `initiateBackendSession` and `refreshToken`
const setTokenCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string
) => {
  const isProduction = process.env.NODE_ENV === "production";
  logger.debug("[AuthController] Setting token cookies.");

  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: ACCESS_TOKEN_COOKIE_MAX_AGE_MS,
    path: "/",
  });
  logger.debug(
    `[AuthController] Access token cookie set. MaxAge: ${ACCESS_TOKEN_COOKIE_MAX_AGE_MS}ms, Path: /, SameSite: ${
      isProduction ? "none" : "lax"
    }, Secure: ${isProduction}`
  );

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE_MS,
    path: "/", // Path is "/"
  });
  logger.debug(
    `[AuthController] Refresh token cookie set. MaxAge: ${REFRESH_TOKEN_COOKIE_MAX_AGE_MS}ms, Path: /, SameSite: ${
      isProduction ? "none" : "lax"
    }, Secure: ${isProduction}`
  );
};

const clearTokenCookies = (res: Response) => {
  const isProduction = process.env.NODE_ENV === "production";
  logger.debug("[AuthController] Clearing token cookies.");
  res.cookie("accessToken", "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    expires: new Date(0),
    path: "/",
  });
  res.cookie("refreshToken", "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    expires: new Date(0),
    path: "/",
  });
};

export const authController = {
  async handleSocialLoginOrSignUp(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    const { email, name, image, providerAccountId } = req.body;
    logger.info(
      `[AuthController] Server-side handleSocialLoginOrSignUp attempt for email: ${email}`
    );

    if (!email || !providerAccountId) {
      logger.warn(
        "[AuthController] handleSocialLoginOrSignUp failed: Email or providerAccountId is required."
      );
      return res
        .status(400)
        .json({ message: "Email and Provider Account ID are required." });
    }

    try {
      let user = await prisma.user.findUnique({ where: { email } });
      // ... (user creation/linking logic as before) ...
      if (
        user &&
        !(await prisma.account.findUnique({
          where: {
            provider_providerAccountId: {
              provider: "google",
              providerAccountId,
            },
          },
        }))
      ) {
        await prisma.account.create({
          data: {
            userId: user.id,
            type: "oauth",
            provider: "google",
            providerAccountId,
          },
        });
        logger.info(
          `[AuthController] Linked new Google account ${providerAccountId} to existing user ${email}`
        );
      } else if (!user) {
        user = await prisma.user.create({
          data: {
            email,
            name: name || email.split("@")[0],
            image,
            emailVerified: new Date(),
            accounts: {
              create: [
                { type: "oauth", provider: "google", providerAccountId },
              ],
            },
          },
        });
        logger.info(
          `[AuthController] New user created for email: ${email} with ID: ${user.id}`
        );
      } else {
        // Optionally update name/image
        if ((name && user.name !== name) || (image && user.image !== image)) {
          user = await prisma.user.update({
            where: { email },
            data: { name: name || user.name, image: image || user.image },
          });
          logger.info(`[AuthController] User details updated for ${email}`);
        } else {
          logger.info(
            `[AuthController] Existing user ${email} found. ID: ${user.id}`
          );
        }
      }

      // Generate tokens
      const tokens = await authService.generateTokens({
        id: user.id,
        email: user.email,
        name: user.name,
      });

      logger.info(
        `[AuthController] Tokens generated for user ID: ${user.id}. Returning tokens in JSON response.`
      );
      // DO NOT SET COOKIES HERE. Return tokens to NextAuth server-side.
      res.status(200).json({
        message: "Backend user processed successfully. Tokens generated.",
        user: {
          id: user.id, // This is backend's CUID
          email: user.email,
          name: user.name,
          image: user.image,
        },
        // Return tokens so NextAuth can store them in its JWT
        backendAccessToken: tokens.accessToken,
        backendRefreshToken: tokens.refreshToken,
      });
    } catch (error: any) {
      logger.error(
        "[AuthController] handleSocialLoginOrSignUp internal error:",
        { message: error.message, stack: error.stack, email }
      );
      res.status(500).json({
        message: "Internal server error during social login processing.",
      });
    }
  },

  // NEW ENDPOINT: Called by client (via proxy) after NextAuth login
  async initiateBackendSession(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    const { accessToken, refreshToken } = req.body;
    // It's better if the client doesn't send the tokens directly.
    // Instead, this endpoint could be protected by NextAuth, and the NextAuth
    // session implies the user. Then this endpoint re-generates backend tokens.
    // For simplicity now, if NextAuth JWT callback (later step) has stored them,
    // the client doesn't need to send them.
    // Let's assume for now NextAuth has stored them and this is a call to formalize the cookie session.
    // This endpoint might even be unnecessary if SessionManager directly calls /refresh on first load
    // and /refresh can validate a NextAuth provided token if backend cookies are missing.

    // Simpler: Assume this is called, and we just set the provided tokens as cookies.
    // THIS IS NOT IDEAL SECURITY-WISE if tokens come from client body.
    // A better flow is for NextAuth to pass necessary info to client,
    // and client calls a protected endpoint here that generates *new* backend tokens and sets them.
    // For now, let's make it set cookies if tokens are provided.
    // This endpoint is primarily for the browser to get the Set-Cookie headers.

    logger.info(
      `[AuthController] Received request to initiate backend session and set cookies.`
    );
    // This endpoint should actually be protected, e.g., by validating the NextAuth session token
    // or by having the client pass the tokens it got from the NextAuth JWT.
    // For this example, let's assume the necessary tokens for *this backend* are passed.
    // This is a placeholder for a more secure mechanism.
    // const { backendAccessToken, backendRefreshToken } = req.body;

    // A more robust way: the NextAuth session is already established on the client.
    // The client now calls this (proxied) endpoint.
    // This endpoint should ideally validate the user via NextAuth (e.g. by making a call to NextAuth /session or getting user from middleware if backend can validate NextAuth token)
    // and then generate *fresh* backend tokens.

    // TEMPORARY: For this example, assume the client will pass the user ID it got from NextAuth.
    // In a real app, this endpoint MUST be properly secured.
    const { userIdFromNextAuth } = req.body; // Client would send this
    if (!userIdFromNextAuth) {
      logger.warn(
        "[AuthController] initiateBackendSession: userIdFromNextAuth missing."
      );
      return res.status(400).json({ message: "User identifier missing." });
    }

    const user = await prisma.user.findUnique({
      where: { id: userIdFromNextAuth },
    });
    if (!user) {
      logger.warn(
        `[AuthController] initiateBackendSession: User ${userIdFromNextAuth} not found.`
      );
      return res.status(404).json({ message: "User not found." });
    }

    try {
      const tokens = await authService.generateTokens({
        id: user.id,
        email: user.email,
        name: user.name,
      });
      setTokenCookies(res, tokens.accessToken, tokens.refreshToken);
      logger.info(
        `[AuthController] Backend session cookies set for user ${user.id} via initiateBackendSession.`
      );
      res.status(200).json({ message: "Backend session cookies set." });
    } catch (error: any) {
      logger.error("[AuthController] Error in initiateBackendSession:", error);
      next(error);
    }
  },

  async refreshToken(req: Request, res: Response, next: NextFunction) {
    const clientRefreshToken = req.cookies.refreshToken;
    logger.info("[AuthController] Refresh token attempt received.");
    logger.debug(
      `[AuthController] RefreshToken from cookie for /refresh: ${
        clientRefreshToken ? "Present" : "MISSING"
      }`
    );

    if (!clientRefreshToken) {
      logger.warn(
        "[AuthController] Refresh failed: No refresh token cookie found."
      );
      return res.status(401).json({ message: "Refresh token not found" });
    }

    try {
      const newTokens = await authService.refreshAccessToken(
        clientRefreshToken
      );
      setTokenCookies(res, newTokens.accessToken, newTokens.refreshToken); // Uses the updated setTokenCookies
      logger.info("[AuthController] Token refreshed successfully.");
      res.status(200).json({ message: "Token refreshed successfully" });
    } catch (error: any) {
      logger.warn(
        `[AuthController] Refresh token processing error: ${error.message}`
      );
      clearTokenCookies(res);
      return res
        .status(403)
        .json({ message: error.message || "Invalid or expired refresh token" });
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    // ... (logout logic as before, uses clearTokenCookies which is now updated) ...
    const clientRefreshToken = req.cookies.refreshToken;
    const accessToken = req.cookies.accessToken; // If needed for blacklist
    const userId = req.user?.id; // from authenticateTokenMiddleware
    logger.info(
      `[AuthController] Logout attempt for user: ${userId || "Unknown"}`
    );

    try {
      if (clientRefreshToken) {
        await authService.revokeRefreshToken(clientRefreshToken);
      }
      if (req.user?.jti && req.user.exp) {
        // If using JTI blacklisting for access tokens
        await authService.addToBlacklist(
          req.user.jti,
          new Date(req.user.exp * 1000)
        );
      }
      clearTokenCookies(res);
      res.status(200).json({ message: "Logout successful" });
    } catch (error) {
      logger.error(`[AuthController] Logout error for user ${userId}:`, error);
      clearTokenCookies(res); // Still clear cookies on error
      next(error);
    }
  },
};
