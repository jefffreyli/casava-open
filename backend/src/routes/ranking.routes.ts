import express from "express";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";
import { rankingController } from "../controllers/ranking.controller.js";

const router = express.Router();

/**
 * POST /api/listings/rank
 * Rank listings based on detailed user preferences
 */
router.post(
  "/rank",
  authenticateTokenMiddleware,
  rankingController.rankListings
);

/**
 * POST /api/listings/recommendations
 * Get quick recommendations based on simple criteria
 */
router.post(
  "/recommendations",
  authenticateTokenMiddleware,
  rankingController.getRecommendations
);

export default router;
