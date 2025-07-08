import { Router } from "express";
import listingRoutes from "./listing.routes.js";
import processingRoutes from "./processing.routes.js";
import userRoutes from "./user.routes.js";
import feedRoutes from "./feed.routes.js";
import authApiRoutes from "./auth.routes.js";
import savedListingsRoutes from "./savedListings.routes.js";
import pinnedListingsRoutes from "./pinnedListings.routes.js";
import rankingRoutes from "./ranking.routes.js";
// import { verifyNeonTokenMiddleware } from "../middleware/neonAuth.middleware.js";
import logger from "../utils/logger.js";
import checkoutRoutes from "./checkout.routes.js";
import chatRoutes from "./chat.routes.js";
import testRoutes from "./test.routes.js";
import assistantRoutes from "./assistant.routes.js";
import cityRoutes from "./city.routes.js";
import feedbackRoutes from "./feedback.routes.js";
import verificationRoutes from "./verification.routes.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();

// Public authentication routes (login, session, logout)
router.use("/auth", authApiRoutes);
logger.info("[Router] /api/auth routes configured.");

// Apply custom JWT middleware to everything below
router.use(authenticateTokenMiddleware);
logger.info('[Router] Global custom JWT authentication middleware applied to all subsequent routes.');

// Protected routes
router.use("/listings/saved", savedListingsRoutes);
router.use("/listings/pinned", pinnedListingsRoutes);
router.use("/listings", listingRoutes);
router.use("/listings", rankingRoutes);
router.use("/processing", processingRoutes);
router.use("/user", userRoutes);
router.use("/feeds", feedRoutes);
router.use("/checkout", checkoutRoutes);
router.use("/chat", chatRoutes);
router.use("/assistant", assistantRoutes);
router.use("/cities", cityRoutes);
router.use("/feedback", feedbackRoutes);
router.use("/verification", verificationRoutes);

// Health check – still protected, since it's declared after auth middleware
router.get("/health", (_req, res) => {
  res.status(200).json({ status: "UP", timestamp: new Date().toISOString() });
});

// Test routes (development only)
if (process.env.NODE_ENV !== "production") {
  router.use("/test", testRoutes);
  logger.info("[Router] /api/test routes configured (development only).");
}

export default router;
