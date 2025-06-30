import { Router } from "express";
import { PinnedListingsController } from "../controllers/pinnedListings.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();
const pinnedListingsController = new PinnedListingsController();

// All routes require authentication
router.use(authenticateTokenMiddleware);

// Pin a listing
router.post(
  "/:listingId/pin",
  pinnedListingsController.pinListing.bind(pinnedListingsController)
);

// Unpin a listing
router.delete(
  "/:listingId/pin",
  pinnedListingsController.unpinListing.bind(pinnedListingsController)
);

// Get all pinned listings for the authenticated user
router.get(
  "/",
  pinnedListingsController.getPinnedListings.bind(pinnedListingsController)
);

// Check if a listing is pinned by the authenticated user
router.get(
  "/:listingId/pin/status",
  pinnedListingsController.checkPinStatus.bind(pinnedListingsController)
);

// Batch check pin status for multiple listings
router.post(
  "/batch/pin/status",
  pinnedListingsController.batchCheckPinStatus.bind(pinnedListingsController)
);

// Reorder pinned listings
router.put(
  "/reorder",
  pinnedListingsController.reorderPinnedListings.bind(pinnedListingsController)
);

// Replace all pinned listings (for assistant top 3)
router.post(
  "/replace-all",
  pinnedListingsController.replaceAllPinnedListings.bind(
    pinnedListingsController
  )
);

export default router;
