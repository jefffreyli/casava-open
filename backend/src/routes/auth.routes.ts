// backend/src/routes/auth.routes.ts
import { Router } from "express";
import { verifyNeonTokenMiddleware } from "../middleware/neonAuth.middleware.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";
import logger from "../utils/logger.js";
import { prisma } from "../lib/prisma.js";
import { SignJWT } from "jose";

const router = Router();

// ---------------------------------------------------------------------------
//  POST /auth/session  → Validate Neon/Stack token and issue backend cookie
// ---------------------------------------------------------------------------
router.post(
  "/session",
  verifyNeonTokenMiddleware,
  async (req, res, next) => {
    try {
      if (!req.user || !req.user.id) {
        return res
          .status(401)
          .json({ message: "User identity not verified." });
      }

      const { id: userId, email, name, image, role } = req.user;

      // 1️⃣  Ensure the user exists (upsert) in our local DB
      logger.info(`[AuthRoutes] Creating/updating user session for userId: ${userId}, email: ${email}`);
      
      // For Stack Auth, we need to check if the user already exists first
      // since Stack Auth doesn't provide email/name in the JWT
      const existingUser = await prisma.user.findUnique({
        where: { id: userId },
      });

      const dbUser = await prisma.user.upsert({
        where: { id: userId },
        update: {
          // Only update fields if they're provided and different
          ...(name && name !== existingUser?.name ? { name } : {}),
          ...(email && email !== existingUser?.email ? { email } : {}),
          ...(image && image !== existingUser?.image ? { image } : {}),
        },
        create: {
          id: userId,
          email: email || `user_${userId}@casava.app`,
          name: name || null,
          image: image || null,
          updatedAt: new Date(),
        },
      });

      // 2️⃣  Sign our own short-lived JWT for backend sessions
      const secret = new TextEncoder().encode(process.env.BACKEND_JWT_SECRET);
      const accessToken = await new SignJWT({
        userId: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        role: role ?? null,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("24h")
        .sign(secret);

      // 3️⃣  Set cookie – httpOnly so JS cannot access it
      res.cookie("accessToken", accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        path: "/",
      });

      logger.info(`[AuthRoutes] Backend session initiated for ${dbUser.id}`);
      return res.status(200).json({
        success: true,
        message: "Backend session initiated.",
        user: { ...dbUser, role },
      });
    } catch (error) {
      logger.error("[AuthRoutes] /session error", error);
      next(error);
    }
  }
);

// ---------------------------------------------------------------------------
//  GET /auth/me  → Return user info using backend session cookie
// ---------------------------------------------------------------------------
router.get("/me", authenticateTokenMiddleware, async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        emailVerified: true,
        isVerified: true,
        phoneVerified: true,
      },
    });

    if (!dbUser) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({ user: { ...dbUser, role: req.user.role } });
  } catch (e) {
    logger.error("[AuthRoutes] /me error", e);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ---------------------------------------------------------------------------
//  POST /auth/logout  → Clear backend cookie and let frontend revoke Stack auth
// ---------------------------------------------------------------------------
router.post("/logout", (_req, res) => {
  res.cookie("accessToken", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
  });
  logger.info("[AuthRoutes] Backend cookie cleared for logout.");
  return res.status(200).json({ message: "Backend session cleared" });
});

export default router;
