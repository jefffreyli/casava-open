import { Request, Response, NextFunction } from "express";
import { PrismaClient, User } from "@prisma/client"; // Import User type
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
    path: "/",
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
    const { email, name, image, provider, providerAccountId } = req.body;
    logger.info(
      `[AuthController] Server-side handleSocialLoginOrSignUp attempt for email: ${email}, provider: ${provider}, providerAccountId: ${providerAccountId}`
    );

    if (!email || !provider || !providerAccountId) {
      logger.warn(
        "[AuthController] handleSocialLoginOrSignUp failed: Email, Provider, or Provider Account ID is required."
      );
      return res.status(400).json({
        message: "Email, Provider, and Provider Account ID are required.",
      });
    }

    try {
      let appUser: User; // To store the Prisma User model instance

      // Step 1: Check if this external account (provider + providerAccountId) already exists
      const existingAccount = await prisma.account.findUnique({
        where: {
          provider_providerAccountId: {
            provider: provider,
            providerAccountId: providerAccountId,
          },
        },
        include: { user: true }, // Include the user associated with this account
      });

      if (existingAccount) {
        // Case A: External account is already known. This is our user.
        appUser = existingAccount.user;
        logger.info(
          `[AuthController] Existing account found for provider ${provider} and ID ${providerAccountId}. User ID: ${appUser.id}`
        );

        // Optionally update user's name/image from the latest profile data
        if (
          (name && appUser.name !== name) ||
          (image && appUser.image !== image)
        ) {
          appUser = await prisma.user.update({
            where: { id: appUser.id },
            data: {
              name: name || appUser.name,
              image: image || appUser.image,
              updatedAt: new Date(), // Explicitly set updatedAt
            },
          });
          logger.info(
            `[AuthController] User details updated for ${appUser.email}`
          );
        }
      } else {
        // Case B: External account is new to the system.
        // Step 2: Check if a user with this email already exists.
        let userByEmail = await prisma.user.findUnique({
          where: { email: email },
        });

        if (userByEmail) {
          // Case B.i: User with this email exists. Link this new external account to them.
          appUser = userByEmail;
          await prisma.account.create({
            data: {
              userId: appUser.id,
              type: "oauth", // Assuming "oauth" for social logins, can be made dynamic
              provider: provider,
              providerAccountId: providerAccountId,
              // Potentially store provider's access/refresh tokens if your app needs them directly
            },
          });
          logger.info(
            `[AuthController] Linked new ${provider} account ${providerAccountId} to existing user ${email} (User ID: ${appUser.id})`
          );
        } else {
          // Case B.ii: New user. Create User record and the Account record linking them.
          appUser = await prisma.user.create({
            data: {
              email: email,
              name: name || email.split("@")[0], // Default name if not provided
              image: image,
              emailVerified: new Date(), // Assume email is verified by OAuth provider
              accounts: {
                create: [
                  {
                    type: "oauth", // Assuming "oauth"
                    provider: provider,
                    providerAccountId: providerAccountId,
                  },
                ],
              },
            },
          });
          logger.info(
            `[AuthController] New user created for email ${email} (User ID: ${appUser.id}) and linked ${provider} account ${providerAccountId}.`
          );
        }
      }

      // Generate backend-specific tokens for this appUser
      const tokens = await authService.generateTokens({
        id: appUser.id,
        email: appUser.email, // Ensure email is not null
        name: appUser.name, // Ensure name is not null
      });

      logger.info(
        `[AuthController] Tokens generated for user ID: ${appUser.id}. Returning tokens in JSON response.`
      );

      // Return backend tokens and user info to NextAuth server-side
      res.status(200).json({
        message: "Backend user processed successfully. Tokens generated.",
        user: {
          // Send back our internal user representation
          id: appUser.id,
          email: appUser.email,
          name: appUser.name,
          image: appUser.image,
        },
        backendAccessToken: tokens.accessToken,
        backendRefreshToken: tokens.refreshToken,
      });
    } catch (error: any) {
      logger.error(
        "[AuthController] handleSocialLoginOrSignUp internal error:",
        {
          message: error.message,
          stack: error.stack,
          email,
          provider,
          providerAccountId,
        }
      );
      next(error); // Pass to global error handler
    }
  },

  async initiateBackendSession(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    const { userIdFromNextAuth } = req.body;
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
      setTokenCookies(res, newTokens.accessToken, newTokens.refreshToken);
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
    const clientRefreshToken = req.cookies.refreshToken;
    const userId = req.user?.id; // Available if authenticateTokenMiddleware ran successfully
    const jtiToBlacklist = req.user?.jti; // JTI of the access token used for this logout request
    const expToBlacklist = req.user?.exp; // Expiry of that access token

    logger.info(
      `[AuthController] Logout attempt for user: ${
        userId || "Unknown"
      }, JTI to blacklist: ${jtiToBlacklist}`
    );

    try {
      if (clientRefreshToken) {
        await authService.revokeRefreshToken(clientRefreshToken);
        logger.info(
          `[AuthController] Refresh token for user ${userId} revoked.`
        );
      }
      // Blacklist the current access token's JTI
      if (jtiToBlacklist && expToBlacklist) {
        await authService.addToBlacklist(
          jtiToBlacklist,
          new Date(expToBlacklist * 1000)
        );
        logger.info(
          `[AuthController] Access token JTI ${jtiToBlacklist} for user ${userId} added to blacklist.`
        );
      } else {
        logger.warn(
          `[AuthController] Could not blacklist JTI on logout: JTI or EXP missing from req.user. This may happen if logout is called on an already invalid session.`
        );
      }

      clearTokenCookies(res); // This clears accessToken and refreshToken from browser
      res.status(200).json({ message: "Logout successful" });
    } catch (error) {
      logger.error(`[AuthController] Logout error for user ${userId}:`, error);
      clearTokenCookies(res); // Still try to clear cookies on error
      next(error);
    }
  },
};
