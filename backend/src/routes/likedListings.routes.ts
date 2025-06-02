import { Router } from "express";
import { LikedListingsController } from "../controllers/likedListings.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();
const likedListingsController = new LikedListingsController();

// All routes require authentication
router.use(authenticateTokenMiddleware);

// Toggle like status for a listing
router.post(
  "/:listingId/toggle",
  likedListingsController.toggleLike.bind(likedListingsController)
);

// Get all liked listings for the authenticated user
router.get(
  "/",
  likedListingsController.getLikedListings.bind(likedListingsController)
);

// Check if a listing is liked by the authenticated user
router.get(
  "/:listingId/status",
  likedListingsController.checkLikeStatus.bind(likedListingsController)
);

export default router;
