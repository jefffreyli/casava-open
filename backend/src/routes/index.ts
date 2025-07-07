import { Router } from "express";
import listingRoutes from "./listing.routes.js";
import processingRoutes from "./processing.routes.js";
import userRoutes from "./user.routes.js";
import feedRoutes from "./feed.routes.js";
import authApiRoutes from "./auth.routes.js";
import savedListingsRoutes from "./savedListings.routes.js";
import pinnedListingsRoutes from "./pinnedListings.routes.js";
import rankingRoutes from "./ranking.routes.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";
import logger from "../utils/logger.js";
import checkoutRoutes from "./checkout.routes.js";
import chatRoutes from "./chat.routes.js";
import testRoutes from "./test.routes.js";
import assistantRoutes from "./assistant.routes.js";
import cityRoutes from "./city.routes.js";
import feedbackRoutes from "./feedback.routes.js";
import verificationRoutes from "./verification.routes.js";

const router = Router();

// Public authentication routes (login, refresh)
router.use("/auth", authApiRoutes);
logger.info("[Router] /api/auth routes configured.");

// Protected routes - apply JWT authentication middleware
// Any route defined after this middleware will require a valid accessToken
// router.use(authenticateTokenMiddleware); // Global protection
// logger.info('[Router] Global JWT authentication middleware applied.');

// Or apply middleware selectively:
router.use("/listings/saved", authenticateTokenMiddleware, savedListingsRoutes);
logger.info("[Router] /api/listings/saved routes configured with JWT auth.");

router.use(
  "/listings/pinned",
  authenticateTokenMiddleware,
  pinnedListingsRoutes
);
logger.info("[Router] /api/listings/pinned routes configured with JWT auth.");

router.use("/listings", authenticateTokenMiddleware, listingRoutes);
logger.info("[Router] /api/listings routes configured with JWT auth.");

// Ranking routes - for AI-powered listing ranking and recommendations
router.use("/listings", authenticateTokenMiddleware, rankingRoutes);
logger.info("[Router] /api/listings ranking routes configured with JWT auth.");

router.use("/processing", authenticateTokenMiddleware, processingRoutes); // Example: if processing needs auth
logger.info("[Router] /api/processing routes configured with JWT auth.");

// User routes - some might be public (like addNewUser if not handled by NextAuth signup)
// or protected (like getting current user profile details)
router.use("/user", userRoutes); // Apply auth middleware within userRoutes for specific endpoints if needed
logger.info("[Router] /api/user routes configured.");

router.use("/feeds", authenticateTokenMiddleware, feedRoutes);
logger.info("[Router] /api/feeds routes configured with JWT auth.");

router.use("/checkout", checkoutRoutes);

// Chat routes - AI assistant with embeddings search (allow without auth for demo)
router.use("/chat", chatRoutes);
logger.info("[Router] /api/chat routes configured (no auth required).");

// Assistant routes - personalized results using embeddings
router.use("/assistant", assistantRoutes);
logger.info("[Router] /api/assistant routes configured.");

// City routes - get available cities (public)
router.use("/cities", cityRoutes);
logger.info("[Router] /api/cities routes configured.");

// Feedback routes - submit feedback (public), manage feedback (protected)
router.use("/feedback", feedbackRoutes);
logger.info("[Router] /api/feedback routes configured.");

// Verification routes - phone number verification (protected)
router.use("/verification", verificationRoutes);
logger.info("[Router] /api/verification routes configured with JWT auth.");

// Health check endpoint (public)
router.get("/health", (req, res) => {
  logger.info("[Router] Health check accessed.");
  res.status(200).json({ status: "UP", timestamp: new Date().toISOString() });
});

// Test routes for development (only in development mode)
if (process.env.NODE_ENV !== "production") {
  router.use("/test", testRoutes);
  logger.info("[Router] /api/test routes configured (development only).");
}

export default router;
