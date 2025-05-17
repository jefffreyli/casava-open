import { Router } from "express";
import listingRoutes from "./listing.routes.js";
import processingRoutes from "./processing.routes.js";
import scraperRoutes from "./scraper.routes.js";
import userRoutes from "./user.routes.js";
import rssRoutes from "./rss.routes.js";
import feedRoutes from "./feed.routes.js";
import authApiRoutes from "./auth.routes.js"; // Your new JWT auth routes
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";
import logger from "../utils/logger.js";

const router = Router();

// Public authentication routes (login, refresh)
router.use("/auth", authApiRoutes);
logger.info("[Router] /api/auth routes configured.");

// Protected routes - apply your JWT authentication middleware
// Any route defined after this middleware will require a valid accessToken
// router.use(authenticateTokenMiddleware); // Global protection
// logger.info('[Router] Global JWT authentication middleware applied.');

// Or apply middleware selectively:
router.use("/listings", authenticateTokenMiddleware, listingRoutes);
logger.info("[Router] /api/listings routes configured with JWT auth.");

router.use("/processing", authenticateTokenMiddleware, processingRoutes); // Example: if processing needs auth
logger.info("[Router] /api/processing routes configured with JWT auth.");

// Scraper routes might be internal or need a different kind of protection (e.g., API key)
// For now, let's assume they also need user authentication
router.use("/scraper", authenticateTokenMiddleware, scraperRoutes);
logger.info("[Router] /api/scraper routes configured with JWT auth.");

// User routes - some might be public (like addNewUser if not handled by NextAuth signup)
// or protected (like getting current user profile details)
router.use("/user", userRoutes); // Apply auth middleware within userRoutes for specific endpoints if needed
logger.info("[Router] /api/user routes configured.");

router.use("/rss", rssRoutes); // RSS might be public or need specific auth
logger.info("[Router] /api/rss routes configured.");

router.use("/feeds", authenticateTokenMiddleware, feedRoutes);
logger.info("[Router] /api/feeds routes configured with JWT auth.");

// Health check endpoint (public)
router.get("/health", (req, res) => {
  logger.info("[Router] Health check accessed.");
  res.status(200).json({ status: "UP", timestamp: new Date().toISOString() });
});

export default router;
