import { Request, Response, NextFunction } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import logger from "../utils/logger.js";

// ---------------------------------------------------------------------------
//  Neon / Stack Auth JWT verification middleware
//  • Looks for a Bearer token or the default Stack cookie (stack.auth.token)
//  • Verifies signature via Neon-provided JWKS                           
//  • Attaches minimal user object on req for downstream handlers         
// ---------------------------------------------------------------------------

const JWKS_URL =
  process.env.JWKS_URL ||
  process.env.NEON_JWKS_URL ||
  process.env.JWKS_URI;

if (!JWKS_URL) {
  logger.error("[NeonAuth] Missing JWKS_URL – aborting start‐up");
  process.exit(1);
}

// Remote JWK Set – jose caches keys internally (per-kid) with sensible TTL
const jwks = createRemoteJWKSet(new URL(JWKS_URL));

// Stack Auth stores the JWT in the 'stack-access' cookie as an array [refreshToken, accessToken]
export async function authenticateTokenMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // 1️⃣  Extract the JWT – header first, cookie second
    let token: string | undefined;

    const header = req.header("authorization");
    if (header?.startsWith("Bearer ")) {
      token = header.slice(7).trim();
      logger.debug("[NeonAuth] Found token in Authorization header");
    }

    if (!token) {
      logger.debug("[NeonAuth] Checking cookies:", Object.keys(req.cookies || {}));
      
      // Stack Auth stores tokens in 'stack-access' cookie as an array
      const stackAccessCookie = req.cookies?.['stack-access'];
      if (stackAccessCookie) {
        try {
          // Parse the cookie value - it's stored as a JSON array
          const tokenArray = JSON.parse(stackAccessCookie);
          // The access token is the second element (index 1)
          if (Array.isArray(tokenArray) && tokenArray.length >= 2) {
            token = tokenArray[1];
            logger.debug(`[NeonAuth] Found token in stack-access cookie`);
          }
        } catch (parseError) {
          logger.debug("[NeonAuth] Failed to parse stack-access cookie:", parseError);
        }
      }
    }

    if (!token) {
      logger.debug("[NeonAuth] No JWT provided - neither in header nor cookies");
      return res.status(401).json({ message: "Authentication required" });
    }

    // 2️⃣  Verify signature + expiration via JWKS
    const { payload } = await jwtVerify(token, jwks, {
      algorithms: ["RS256", "ES256"],
    });

    if (!payload.sub) throw new Error("JWT missing subject (sub) claim");

    // Log the payload to see what Stack Auth provides
    logger.debug("[NeonAuth] JWT payload:", payload);

    // 3️⃣  Attach user details (keep minimal – DB look-ups add more)
    // Stack Auth doesn't include email/name in the JWT, only sub and role
    req.user = {
      id: payload.sub,
      email: null, // Stack Auth doesn't include email in JWT
      name: null,  // Stack Auth doesn't include name in JWT
      role: typeof payload.role === "string" ? payload.role : null,
      image: null, // Stack Auth doesn't include image in JWT
    };

    logger.debug(`[NeonAuth] Authenticated ${payload.sub}`);
    return next();
  } catch (e) {
    logger.warn("[NeonAuth] JWT verification failed", {
      error: e instanceof Error ? e.message : String(e),
    });
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

// Back-compat: previous code imported verifyNeonTokenMiddleware. Re-export alias.
export { authenticateTokenMiddleware as verifyNeonTokenMiddleware }; 