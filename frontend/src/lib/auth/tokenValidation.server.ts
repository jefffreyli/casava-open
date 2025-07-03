import { jwtVerify, importSPKI } from "jose";
import type { JWTPayload } from "jose";
import logger from "@/utils/logger";

interface AccessTokenPayload extends JWTPayload {
  userId: string;
  role?: string;
  name?: string | null;
  email?: string | null;

  [propName: string]: unknown;
}

let publicKey: CryptoKey | undefined;

async function getPublicKey(): Promise<CryptoKey> {
  if (publicKey) {
    return publicKey;
  }
  const publicKeyPem = process.env.JWT_PUBLIC_KEY;
  if (!publicKeyPem) {
    logger.error(
      "[TokenValidation.server] JWT_PUBLIC_KEY is not set in Next.js server environment."
    );
    throw new Error("JWT_PUBLIC_KEY is not configured for the Next.js server.");
  }
  try {
    publicKey = await importSPKI(publicKeyPem, "RS256");
    return publicKey;
  } catch (error) {
    logger.error(
      "[TokenValidation.server] Failed to import JWT public key:",
      error instanceof Error ? error : String(error)
    );
    throw new Error("Failed to import JWT public key.");
  }
}

/**
 * Verifies the access token on the Next.js server-side.
 * This provides a "best-effort" authentication status for initial UI rendering.
 * It does NOT check for token blacklisting as that requires a database call.
 * Full authentication and authorization still happens at the backend API.
 * @param token The access token string
 * @returns The token payload if valid, otherwise null
 */
export async function verifyAccessTokenServerSide(
  token: string
): Promise<AccessTokenPayload | null> {
  if (!token) {
    return null;
  }

  try {
    const key = await getPublicKey();
    const issuer = process.env.JWT_ISSUER;
    const audience = process.env.JWT_AUDIENCE;

    if (!issuer || !audience) {
      logger.error(
        "[TokenValidation.server] JWT_ISSUER or JWT_AUDIENCE is not set in Next.js server environment."
      );
      return null;
    }

    const { payload } = await jwtVerify(token, key, {
      issuer: issuer,
      audience: audience,
      algorithms: ["RS256"],
    });
    // logger.debug('[TokenValidation.server] Token verified successfully server-side for initial render.');
    return payload as AccessTokenPayload;
  } catch {
    // logger.warn(`[TokenValidation.server] Server-side token verification failed: ${error.message}`);
    // Common errors: 'JWTExpired', 'JWSSignatureVerificationFailed', 'JWTClaimValidationFailed' (iss, aud)
    return null;
  }
}
