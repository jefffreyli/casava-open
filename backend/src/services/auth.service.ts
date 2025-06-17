// backend/src/services/auth.service.ts
import { PrismaClient, User } from "@prisma/client";
import crypto from "crypto";
import logger from "../utils/logger.js";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Dynamically import 'jose'
const josePromise = import("jose");

const prisma = new PrismaClient();

const JWT_PRIVATE_KEY_PEM = process.env.JWT_PRIVATE_KEY;
const JWT_PUBLIC_KEY_PEM = process.env.JWT_PUBLIC_KEY;

if (!JWT_PRIVATE_KEY_PEM || !JWT_PUBLIC_KEY_PEM) {
  logger.error(
    "CRITICAL: JWT_PRIVATE_KEY or JWT_PUBLIC_KEY environment variables are not set."
  );
  process.exit(1);
}
if (!process.env.JWT_ISSUER || !process.env.JWT_AUDIENCE) {
  logger.error(
    "CRITICAL: JWT_ISSUER or JWT_AUDIENCE environment variables are not set."
  );
  process.exit(1);
}

const JWT_ISSUER = process.env.JWT_ISSUER!;
const JWT_AUDIENCE = process.env.JWT_AUDIENCE!;
const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || "15m";
const REFRESH_TOKEN_EXPIRY_DAYS = parseInt(
  process.env.REFRESH_TOKEN_EXPIRY_DAYS || "7",
  10
);

// These will be initialized after the jose module is loaded
let privateKey: CryptoKey;
let publicKey: CryptoKey;
let SignJWT: typeof import("jose").SignJWT;
let jwtVerify: typeof import("jose").jwtVerify;
let importPKCS8: typeof import("jose").importPKCS8;
let importSPKI: typeof import("jose").importSPKI;

// Initialize keys and jose functions once the module is loaded
const initializeJoseAndKeys = async () => {
  try {
    const jose = await josePromise;
    SignJWT = jose.SignJWT;
    jwtVerify = jose.jwtVerify;
    importPKCS8 = jose.importPKCS8;
    importSPKI = jose.importSPKI;

    if (!JWT_PRIVATE_KEY_PEM || !JWT_PUBLIC_KEY_PEM) {
      throw new Error("JWT keys are not defined in environment variables.");
    }
    privateKey = await importPKCS8(JWT_PRIVATE_KEY_PEM, "RS256");
    publicKey = await importSPKI(JWT_PUBLIC_KEY_PEM, "RS256");
    logger.info(
      "[AuthService] RSA keys and jose functions imported successfully."
    );
  } catch (error) {
    logger.error("[AuthService] Failed to import RSA keys or jose functions:", {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    process.exit(1);
  }
};

// Call initialization.
(async () => {
  await initializeJoseAndKeys();
})();

// Corrected TokenPayload interface
interface TokenPayload {
  // Standard JWT claims (as defined in jose.JWTPayload)
  iss?: string; // Issuer
  sub?: string; // Subject (typically the user ID)
  aud?: string | string[]; // Audience
  jti?: string; // JWT ID
  nbf?: number; // Not Before
  exp?: number; // Expiration Time
  iat?: number; // Issued At

  // Your application-specific custom claims
  userId: string; // Explicitly including userId as per your application's needs
  role?: string;
  name?: string | null;
  email?: string | null;

  // Explicit index signature to satisfy JWTPayload compatibility for SignJWT
  [propName: string]: any;
}

export const authService = {
  async generateTokens(
    user: Pick<User, "id" | "email" | "name"> & { role?: string }
  ) {
    if (!SignJWT || !privateKey) {
      logger.error(
        "[AuthService] Jose SignJWT or privateKey not initialized before generateTokens call."
      );
      throw new Error(
        "Authentication service not ready. Jose components failed to load."
      );
    }
    logger.debug(`[AuthService] Generating tokens for user ID: ${user.id}`);
    const accessTokenJti = crypto.randomUUID();

    // Construct the payload according to your TokenPayload interface
    const accessTokenPayload: TokenPayload = {
      // Standard claims that will be set.
      // Methods like .setIssuer(), .setAudience(), .setSubject() on SignJWT
      // will also set/override these. It's fine to define them here for clarity
      // of the payload structure you're working with initially.
      sub: user.id, // Standard 'subject' claim for the user ID
      jti: accessTokenJti,
      userId: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
    };

    const accessToken = await new SignJWT(accessTokenPayload) // Pass the structured payload
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      // .setSubject(user.id) // 'sub' is already in accessTokenPayload
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_EXPIRY)
      .sign(privateKey);
    logger.info(
      `[AuthService] Access token generated for user ID: ${user.id}, JTI: ${accessTokenJti}`
    );

    const refreshTokenValue = crypto.randomBytes(32).toString("hex");
    const refreshTokenExpiresAt = new Date(
      Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    );
    const hashedRefreshToken = crypto
      .createHash("sha256")
      .update(refreshTokenValue)
      .digest("hex");

    await prisma.refreshToken.create({
      data: {
        token: hashedRefreshToken,
        userId: user.id,
        expiresAt: refreshTokenExpiresAt,
      },
    });
    logger.info(`[AuthService] Refresh token stored for user ID: ${user.id}`);

    return { accessToken, refreshToken: refreshTokenValue };
  },

  async verifyToken(token: string): Promise<TokenPayload | null> {
    if (!jwtVerify || !publicKey) {
      logger.error(
        "[AuthService] Jose jwtVerify or publicKey not initialized before verifyToken call."
      );
      throw new Error(
        "Authentication service not ready. Jose components failed to load."
      );
    }
    logger.debug(
      `[AuthService] Verifying token (first 10 chars): ${token.substring(
        0,
        10
      )}...`
    );
    try {
      const { payload } = await jwtVerify(token, publicKey, {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        algorithms: ["RS256"],
      });
      logger.info(
        `[AuthService] Token verified successfully for user ID: ${payload.sub}, JTI: ${payload.jti}`
      );
      return payload as TokenPayload;
    } catch (error: any) {
      logger.warn(`[AuthService] Token verification failed: ${error.message}`, {
        code: error.code,
        name: error.name,
        tokenProvided: token ? "Yes" : "No",
      });
      return null;
    }
  },

  async isTokenBlacklisted(jti: string): Promise<boolean> {
    if (!jti) {
      logger.debug("[AuthService] No JTI provided for blacklist check.");
      return false;
    }
    logger.debug(`[AuthService] Checking blacklist for JTI: ${jti}`);
    const blacklistedToken = await prisma.jwtBlacklist.findUnique({
      where: { jti },
    });
    if (blacklistedToken) {
      logger.info(`[AuthService] Token JTI: ${jti} is blacklisted.`);
      return true;
    }
    return false;
  },

  async addToBlacklist(jti: string, expiresAt: Date | number): Promise<void> {
    if (!jti) {
      logger.warn("[AuthService] Attempted to add undefined JTI to blacklist.");
      return;
    }
    const expiryDate =
      typeof expiresAt === "number" ? new Date(expiresAt * 1000) : expiresAt;
    if (isNaN(expiryDate.getTime())) {
      logger.error(
        `[AuthService] Invalid expiry date for JTI ${jti} blacklist: ${expiresAt}`
      );
      return;
    }
    logger.info(
      `[AuthService] Adding JTI: ${jti} to blacklist, expires: ${expiryDate.toISOString()}`
    );
    try {
      await prisma.jwtBlacklist.create({
        data: {
          jti,
          expiresAt: expiryDate,
        },
      });
    } catch (error: any) {
      if (error.code === "P2002") {
        // Prisma unique constraint violation
        logger.warn(
          `[AuthService] JTI: ${jti} already in blacklist or race condition occurred.`
        );
      } else {
        logger.error(`[AuthService] Error adding JTI: ${jti} to blacklist:`, {
          message: error.message,
          stack: error.stack,
        });
      }
    }
  },

  async refreshAccessToken(oldClientRefreshToken: string) {
    logger.debug(
      `[AuthService] Attempting to refresh access token with refresh token`
    );
    const hashedOldRefreshToken = crypto
      .createHash("sha256")
      .update(oldClientRefreshToken)
      .digest("hex");

    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: hashedOldRefreshToken },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    if (!storedToken) {
      logger.warn(`[AuthService] Refresh token not found in store.`);
      throw new Error("Refresh token not found or invalid.");
    }
    if (storedToken.revokedAt) {
      logger.warn(
        `[AuthService] Attempt to use a revoked refresh token for user ID: ${storedToken.userId}.`
      );
      throw new Error("Refresh token has been revoked.");
    }
    if (storedToken.expiresAt < new Date()) {
      logger.warn(
        `[AuthService] Attempt to use an expired refresh token for user ID: ${storedToken.userId}.`
      );
      await prisma.refreshToken.delete({ where: { id: storedToken.id } });
      throw new Error("Refresh token has expired.");
    }

    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });
    logger.info(
      `[AuthService] Old refresh token revoked for user ID: ${storedToken.userId}`
    );

    if (!storedToken.user) {
      logger.error(
        `[AuthService] User data not found for refresh token ID: ${storedToken.id}`
      );
      throw new Error("User not found for refresh token");
    }
    logger.info(
      `[AuthService] Generating new tokens for user ID: ${storedToken.userId} after refresh.`
    );
    // Pass all necessary user fields for token generation
    return this.generateTokens({
      id: storedToken.userId,
      email: storedToken.user.email!,
      name: storedToken.user.name /*, role: user.role if applicable */,
    });
  },

  async revokeRefreshToken(clientRefreshToken: string): Promise<boolean> {
    if (!clientRefreshToken) return false;
    logger.debug(`[AuthService] Attempting to revoke refresh token`);
    const hashedRefreshToken = crypto
      .createHash("sha256")
      .update(clientRefreshToken)
      .digest("hex");
    try {
      const updatedToken = await prisma.refreshToken.update({
        where: { token: hashedRefreshToken },
        data: { revokedAt: new Date() },
      });
      if (updatedToken) {
        logger.info(
          `[AuthService] Refresh token for user ID: ${updatedToken.userId} revoked successfully.`
        );
        return true;
      }
      logger.warn(
        `[AuthService] Refresh token not found during revocation attempt.`
      );
      return false;
    } catch (error: any) {
      logger.error(`[AuthService] Error revoking refresh token:`, {
        message: error.message,
        stack: error.stack,
      });
      return false;
    }
  },

  async cleanupExpiredTokens(): Promise<void> {
    const now = new Date();
    try {
      const deletedRefreshTokens = await prisma.refreshToken.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: now } },
            {
              revokedAt: {
                lt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
              },
            }, // Revoked more than 30 days ago
          ],
        },
      });
      if (deletedRefreshTokens.count > 0) {
        logger.info(
          `[AuthService-Cleanup] Deleted ${deletedRefreshTokens.count} expired/old-revoked refresh tokens.`
        );
      }

      const deletedBlacklistedTokens = await prisma.jwtBlacklist.deleteMany({
        where: { expiresAt: { lt: now } },
      });
      if (deletedBlacklistedTokens.count > 0) {
        logger.info(
          `[AuthService-Cleanup] Deleted ${deletedBlacklistedTokens.count} expired blacklisted JWTs.`
        );
      }
    } catch (error: any) {
      logger.error("[AuthService-Cleanup] Error during token cleanup:", {
        message: error.message,
        stack: error.stack,
      });
    }
  },
};

if (process.env.NODE_ENV !== "test") {
  setInterval(() => {
    logger.info("[AuthService-Cleanup] Running scheduled token cleanup...");
    authService.cleanupExpiredTokens().catch((err) =>
      logger.error("Scheduled token cleanup failed:", {
        message: (err as Error).message,
      })
    );
  }, 24 * 60 * 60 * 1000); // Run once a day
}
