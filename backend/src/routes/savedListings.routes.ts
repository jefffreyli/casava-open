import { Router } from "express";
import { SavedListingsController } from "../controllers/savedListings.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();
const savedListingsController = new SavedListingsController();

// All routes require authentication
router.use(authenticateTokenMiddleware);

// Toggle save status for a listing
router.post(
  "/:listingId/toggle",
  savedListingsController.toggleSave.bind(savedListingsController)
);

// Get all saved listings for the authenticated user
router.get(
  "/",
  savedListingsController.getSavedListings.bind(savedListingsController)
);

// Check if a listing is saved by the authenticated user
router.get(
  "/:listingId/status",
  savedListingsController.checkSaveStatus.bind(savedListingsController)
);

// Batch check save status for multiple listings
router.post(
  "/batch/status",
  savedListingsController.batchCheckSaveStatus.bind(savedListingsController)
);

export default router;
