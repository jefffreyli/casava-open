import { Request, Response, NextFunction } from "express";
import { oauthService } from "../services/oauth.service";
import logger from "../utils/logger";

// Environment variables
const FRONTEND_CLIENT_ID = process.env.FRONTEND_CLIENT_ID;
const FRONTEND_REDIRECT_URI = process.env.FRONTEND_REDIRECT_URI;
const ACCESS_TOKEN_EXPIRES_IN = parseInt(
  process.env.ACCESS_TOKEN_EXPIRES_IN || "3600",
  10
);

// Validate required environment variables
if (!FRONTEND_CLIENT_ID || !FRONTEND_REDIRECT_URI) {
  logger.error("Missing required OAuth environment variables:", {
    hasClientId: !!FRONTEND_CLIENT_ID,
    hasRedirectUri: !!FRONTEND_REDIRECT_URI,
    accessTokenExpiresIn: ACCESS_TOKEN_EXPIRES_IN,
  });
  process.exit(1);
}

const DEFAULT_SCOPES = ["openid", "profile", "email", "offline_access"];

export const oauthController = {
  async authorize(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        client_id,
        redirect_uri,
        response_type,
        scope,
        state,
        code_challenge,
        code_challenge_method,
        user_id,
      } = req.query;

      logger.info("Received authorization request:", req.query);

      // Validate client_id
      if (client_id !== FRONTEND_CLIENT_ID) {
        return res.status(400).json({ error: "invalid_client" });
      }

      // Validate redirect_uri
      if (redirect_uri !== FRONTEND_REDIRECT_URI) {
        return res.status(400).json({ error: "invalid_redirect_uri" });
      }

      // Validate response_type
      if (response_type !== "code") {
        const errorUrl = new URL(redirect_uri as string);
        errorUrl.searchParams.set("error", "unsupported_response_type");
        if (state) errorUrl.searchParams.set("state", state as string);
        return res.redirect(errorUrl.toString());
      }

      // Validate PKCE parameters
      if (!code_challenge || code_challenge_method !== "S256") {
        const errorUrl = new URL(redirect_uri as string);
        errorUrl.searchParams.set("error", "invalid_request");
        if (state) errorUrl.searchParams.set("state", state as string);
        return res.redirect(errorUrl.toString());
      }

      // Validate user_id
      if (!user_id) {
        const errorUrl = new URL(redirect_uri as string);
        errorUrl.searchParams.set("error", "access_denied");
        if (state) errorUrl.searchParams.set("state", state as string);
        return res.redirect(errorUrl.toString());
      }

      logger.info("[Auth Flow] Received OAuth authorize request with CUID:", {
        user_id,
        client_id,
        redirect_uri,
        scope,
        code_challenge_method,
        hasCodeChallenge: !!code_challenge,
      });

      // Verify user exists and validate CUID format
      const user = await oauthService.findUserById(user_id as string);
      if (!user) {
        logger.warn(`[OAUTH] User not found with ID: ${user_id}`);
        const errorUrl = new URL(redirect_uri as string);
        errorUrl.searchParams.set("error", "access_denied");
        errorUrl.searchParams.set("error_description", "User not found");
        if (state) errorUrl.searchParams.set("state", state as string);
        return res.redirect(errorUrl.toString());
      }

      // Parse scope
      const scopes = scope ? (scope as string).split(" ") : DEFAULT_SCOPES;

      // Generate authorization code
      const code = oauthService.generateAuthCode(
        client_id as string,
        redirect_uri as string,
        user_id as string,
        scopes,
        code_challenge as string,
        code_challenge_method as "S256"
      );

      // Construct redirect URL
      const redirectUrl = new URL(redirect_uri as string);
      redirectUrl.searchParams.set("code", code);
      if (state) redirectUrl.searchParams.set("state", state as string);

      logger.info(`Redirecting to ${redirectUrl.toString()}`);
      return res.redirect(redirectUrl.toString());
    } catch (error) {
      next(error);
    }
  },

  async token(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        grant_type,
        code,
        redirect_uri,
        client_id,
        code_verifier,
        refresh_token,
      } = req.body;

      logger.info(`Processing token request with grant_type: ${grant_type}`);

      // Validate client_id
      if (client_id !== FRONTEND_CLIENT_ID) {
        return res.status(401).json({ error: "invalid_client" });
      }

      if (grant_type === "authorization_code") {
        // Validate required parameters
        if (!code || !redirect_uri || !code_verifier) {
          return res.status(400).json({ error: "invalid_request" });
        }

        // Validate and consume auth code
        const authCode = oauthService.validateAndConsumeAuthCode(
          code,
          client_id,
          redirect_uri
        );

        if (!authCode) {
          return res.status(400).json({ error: "invalid_grant" });
        }

        // Verify PKCE challenge
        const isValidPkce = oauthService.verifyPkceChallenge(
          code_verifier,
          authCode.codeChallenge,
          authCode.codeChallengeMethod
        );

        if (!isValidPkce) {
          oauthService.deleteAuthCode(code);
          return res.status(400).json({ error: "invalid_grant" });
        }

        // Generate tokens
        const accessToken = oauthService.generateAccessToken(
          authCode.userId,
          authCode.scope,
          client_id
        );

        const refreshToken = oauthService.generateRefreshToken(
          authCode.userId,
          client_id,
          authCode.scope
        );

        // Delete used auth code
        oauthService.deleteAuthCode(code);

        logger.debug("Sending token response:", {
          expiresIn: ACCESS_TOKEN_EXPIRES_IN,
          scope: authCode.scope.join(" "),
        });

        return res.status(200).json({
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: ACCESS_TOKEN_EXPIRES_IN,
          refresh_token: refreshToken,
          scope: authCode.scope.join(" "),
        });
      } else if (grant_type === "refresh_token") {
        // Validate required parameters
        if (!refresh_token) {
          return res.status(400).json({ error: "invalid_request" });
        }

        // Validate refresh token
        const refreshTokenData = oauthService.validateAndUseRefreshToken(
          refresh_token,
          client_id
        );

        if (!refreshTokenData) {
          return res.status(400).json({ error: "invalid_grant" });
        }

        // Generate new access token
        const accessToken = oauthService.generateAccessToken(
          refreshTokenData.userId,
          refreshTokenData.scope,
          client_id
        );

        logger.debug("Sending refresh token response:", {
          expiresIn: ACCESS_TOKEN_EXPIRES_IN,
          scope: refreshTokenData.scope.join(" "),
        });

        return res.status(200).json({
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: ACCESS_TOKEN_EXPIRES_IN,
          scope: refreshTokenData.scope.join(" "),
        });
      } else {
        return res.status(400).json({ error: "unsupported_grant_type" });
      }
    } catch (error) {
      next(error);
    }
  },
};
