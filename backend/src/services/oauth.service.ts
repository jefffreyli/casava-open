import crypto from "crypto";
import jwt, { SignOptions } from "jsonwebtoken";
import { PrismaClient, User } from "@prisma/client";
import logger from "../utils/logger";

const prisma = new PrismaClient();

interface AuthCodeRecord {
  code: string;
  clientId: string;
  redirectUri: string;
  userId: string;
  scope: string[];
  codeChallenge: string;
  codeChallengeMethod: "S256";
  expiresAt: Date;
  used: boolean;
}

interface RefreshTokenRecord {
  token: string;
  userId: string;
  clientId: string;
  scope: string[];
  expiresAt: Date;
  revoked: boolean;
}

// WARNING: In-memory storage. NOT SUITABLE FOR PRODUCTION.
const authCodesStore = new Map<string, AuthCodeRecord>();
const refreshTokensStore = new Map<string, RefreshTokenRecord>();

// Environment variables
const ACCESS_TOKEN_EXPIRES_IN = parseInt(
  process.env.ACCESS_TOKEN_EXPIRES_IN || "3600",
  10
);
const REFRESH_TOKEN_EXPIRES_IN_SECONDS = parseInt(
  process.env.REFRESH_TOKEN_EXPIRES_IN_SECONDS || "2592000",
  10
); // 30 days default
const AUTH_CODE_EXPIRES_IN_SECONDS = parseInt(
  process.env.AUTH_CODE_EXPIRES_IN_SECONDS || "600",
  10
); // 10 minutes default
const BACKEND_JWT_SECRET = process.env.BACKEND_JWT_SECRET;
const BACKEND_JWT_ISSUER = process.env.BACKEND_JWT_ISSUER;
const BACKEND_JWT_AUDIENCE = process.env.BACKEND_JWT_AUDIENCE;

// Validate critical JWT variables
if (!BACKEND_JWT_SECRET || !BACKEND_JWT_ISSUER || !BACKEND_JWT_AUDIENCE) {
  logger.error("Missing required JWT environment variables:", {
    hasSecret: !!BACKEND_JWT_SECRET,
    hasIssuer: !!BACKEND_JWT_ISSUER,
    hasAudience: !!BACKEND_JWT_AUDIENCE,
    accessTokenExpiresIn: ACCESS_TOKEN_EXPIRES_IN,
  });
  process.exit(1);
}

// Helper functions
const base64URLEncode = (str: Buffer): string => {
  return str
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
};

const sha256 = (buffer: string): Buffer => {
  return crypto.createHash("sha256").update(buffer).digest();
};

export const oauthService = {
  async findUserById(userId: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id: userId },
    });
  },

  generateAuthCode(
    clientId: string,
    redirectUri: string,
    userId: string,
    scope: string[],
    codeChallenge: string,
    codeChallengeMethod: "S256"
  ): string {
    const code = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(
      Date.now() + AUTH_CODE_EXPIRES_IN_SECONDS * 1000
    );

    authCodesStore.set(code, {
      code,
      clientId,
      redirectUri,
      userId,
      scope,
      codeChallenge,
      codeChallengeMethod,
      expiresAt,
      used: false,
    });

    logger.info("[Auth Flow] Generating auth code with CUID:", {
      userId,
      clientId,
      scope,
      codeChallengeMethod,
      expiresAt: new Date(Date.now() + AUTH_CODE_EXPIRES_IN_SECONDS * 1000),
    });

    logger.info(
      `Generated auth code for client ${clientId} and user ${userId}`
    );
    return code;
  },

  validateAndConsumeAuthCode(
    code: string,
    clientId: string,
    redirectUri: string
  ): AuthCodeRecord | null {
    const authCode = authCodesStore.get(code);

    if (!authCode) {
      logger.warn(`Auth code ${code} not found`);
      return null;
    }

    if (authCode.used) {
      logger.warn(`Auth code ${code} already used`);
      return null;
    }

    if (authCode.clientId !== clientId) {
      logger.warn(`Auth code ${code} client ID mismatch`);
      return null;
    }

    if (authCode.redirectUri !== redirectUri) {
      logger.warn(`Auth code ${code} redirect URI mismatch`);
      return null;
    }

    if (authCode.expiresAt < new Date()) {
      logger.warn(`Auth code ${code} expired`);
      return null;
    }

    // Mark as used and update expiry
    authCode.used = true;
    authCode.expiresAt = new Date();
    authCodesStore.set(code, authCode);

    return authCode;
  },

  deleteAuthCode(code: string): void {
    authCodesStore.delete(code);
  },

  verifyPkceChallenge(
    codeVerifier: string,
    storedCodeChallenge: string,
    storedCodeChallengeMethod: string
  ): boolean {
    if (storedCodeChallengeMethod !== "S256") {
      logger.warn("Unsupported PKCE challenge method");
      return false;
    }

    const hashedVerifier = base64URLEncode(sha256(codeVerifier));
    const isValid = hashedVerifier === storedCodeChallenge;

    logger.info(
      `PKCE challenge verification ${isValid ? "succeeded" : "failed"}`
    );
    return isValid;
  },

  generateAccessToken(
    userId: string,
    scope: string[],
    clientId: string
  ): string {
    const payload = {
      sub: userId,
      scope,
      client_id: clientId,
    };

    const options: SignOptions = {
      issuer: BACKEND_JWT_ISSUER,
      audience: BACKEND_JWT_AUDIENCE,
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
      algorithm: "HS256",
    };

    logger.info("[Auth Flow] Generating access token with CUID in sub claim:", {
      userId,
      scope,
      clientId,
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
      tokenType: "JWT",
    });

    logger.debug("Generating access token with options:", {
      userId,
      scope,
      clientId,
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
      issuer: BACKEND_JWT_ISSUER,
      audience: BACKEND_JWT_AUDIENCE,
    });

    return jwt.sign(payload, BACKEND_JWT_SECRET, options);
  },

  generateRefreshToken(
    userId: string,
    clientId: string,
    scope: string[]
  ): string {
    const token = crypto.randomBytes(40).toString("hex");
    const expiresAt = new Date(
      Date.now() + REFRESH_TOKEN_EXPIRES_IN_SECONDS * 1000
    );

    refreshTokensStore.set(token, {
      token,
      userId,
      clientId,
      scope,
      expiresAt,
      revoked: false,
    });

    logger.info(
      `Generated refresh token for client ${clientId} and user ${userId}`
    );
    return token;
  },

  validateAndUseRefreshToken(
    refreshTokenValue: string,
    clientId: string
  ): { userId: string; scope: string[] } | null {
    const refreshToken = refreshTokensStore.get(refreshTokenValue);

    if (!refreshToken) {
      logger.warn(`Refresh token ${refreshTokenValue} not found`);
      return null;
    }

    if (refreshToken.revoked) {
      logger.warn(`Refresh token ${refreshTokenValue} is revoked`);
      return null;
    }

    if (refreshToken.clientId !== clientId) {
      logger.warn(`Refresh token ${refreshTokenValue} client ID mismatch`);
      return null;
    }

    if (refreshToken.expiresAt < new Date()) {
      logger.warn(`Refresh token ${refreshTokenValue} expired`);
      return null;
    }

    // Note: In a production environment, implement refresh token rotation here
    return {
      userId: refreshToken.userId,
      scope: refreshToken.scope,
    };
  },

  revokeRefreshToken(refreshTokenValue: string): void {
    const refreshToken = refreshTokensStore.get(refreshTokenValue);
    if (refreshToken) {
      refreshToken.revoked = true;
      refreshTokensStore.set(refreshTokenValue, refreshToken);
      logger.info(`Revoked refresh token ${refreshTokenValue}`);
    }
  },
};
