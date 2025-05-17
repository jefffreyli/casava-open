/**
 * Listing endpoints.
 * Defines routes for listing-related operations.
 * Maps HTTP methods and paths to controller functions.
 *
 * Endpoints:
 * - GET /listings: List all listings with filtering
 * - GET /listings/:id: Get listing by ID
 * - POST /listings: Create new listing
 * - PUT /listings/:id: Update existing listing
 * - DELETE /listings/:id: Delete listing
 */
import express from "express";
import { listingController } from "../controllers/listing.controller.js";

const router = express.Router();

// Get all listings (with optional filtering)
router.get("/", listingController.queryAllListings);

// Get listing by ID
router.get("/:id", listingController.queryListingById);

// Get listings by user ID
router.get("/user/:userId", listingController.queryListingsByUserId);

// Create new listing
router.post("/", listingController.createListing);

// Update existing listing
router.put("/:id", listingController.updateListing);

// Delete listing
router.delete("/:id", listingController.deleteListing);

export default router;
