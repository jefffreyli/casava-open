// backend/src/routes/auth.routes.ts
import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";
import logger from "../utils/logger.js";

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

router.get("/me", authenticateTokenMiddleware, (req, res) => {
  logger.info(
    `[AuthRoutes] Received request for GET /me by user ${
      req.user?.id || "Unknown"
    }`
  );
  if (req.user) {
    res.status(200).json({
      user: {
        // Ensure req.user is populated correctly by authenticateTokenMiddleware
        id: req.user.id,
        role: req.user.role,
        email: req.user.email,
        name: req.user.name,
      },
    });
  } else {
    logger.warn(`[AuthRoutes] GET /me reached but req.user is not set.`);
    res.status(401).json({ message: "Not authenticated" });
  }
});

export default router;
