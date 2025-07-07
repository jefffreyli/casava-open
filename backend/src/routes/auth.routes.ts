// backend/src/routes/auth.routes.ts
import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";
import logger from "../utils/logger.js";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const router = Router();

// Endpoint called by NextAuth server-side after Google authentication
// This handles user creation/lookup in backend and NOW RETURNS backend tokens
router.post("/handle-social-login", (req, res, next) => {
  logger.info(`[AuthRoutes] Received request for POST /handle-social-login`);
  authController.handleSocialLoginOrSignUp(req, res, next);
});

// NEW: Endpoint for client to call (via proxy) to have backend cookies set
// This endpoint might need its own protection if not relying on NextAuth session existing first.
// For simplicity, we assume if client calls this, it's after NextAuth login.
// A better approach would be for this to be protected by your `authenticateTokenMiddleware`
// if the client already received an initial accessToken some other way (e.g. in NextAuth JWT).
// Or, it validates something passed from NextAuth session.
router.post("/initiate-session", (req, res, next) => {
  logger.info(`[AuthRoutes] Received request for POST /initiate-session`);
  authController.initiateBackendSession(req, res, next);
});

router.post("/refresh", (req, res, next) => {
  // This call should now have cookies if initiate-session worked
  logger.info(`[AuthRoutes] Received request for POST /refresh`);
  authController.refreshToken(req, res, next);
});

router.post("/logout", authenticateTokenMiddleware, (req, res, next) => {
  logger.info(
    `[AuthRoutes] Received request for POST /logout by user ${
      req.user?.id || "Unknown"
    }`
  );
  authController.logout(req, res, next);
});

router.get("/me", authenticateTokenMiddleware, async (req, res) => {
  logger.info(
    `[AuthRoutes] Received request for GET /me by user ${
      req.user?.id || "Unknown"
    }`
  );
  if (req.user) {
    try {
      // Get additional user data including verification status
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          phoneNumber: true,
          phoneVerified: true,
          isVerified: true,
          emailVerified: true,
        },
      });

      if (!user) {
        logger.warn(`[AuthRoutes] User ${req.user.id} not found in database`);
        return res.status(404).json({ message: "User not found" });
      }

      res.status(200).json({
        user: {
          id: user.id,
          role: req.user.role,
          email: user.email,
          name: user.name,
          image: user.image,
          phoneNumber: user.phoneNumber,
          phoneVerified: user.phoneVerified,
          isVerified: user.isVerified,
          emailVerified: user.emailVerified,
        },
      });
    } catch (error) {
      logger.error(`[AuthRoutes] Error fetching user data:`, error);
      res.status(500).json({ message: "Internal server error" });
    }
  } else {
    logger.warn(`[AuthRoutes] GET /me reached but req.user is not set.`);
    res.status(401).json({ message: "Not authenticated" });
  }
});

export default router;
