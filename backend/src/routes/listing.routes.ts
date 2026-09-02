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
import express, { Router } from "express";
import { listingController } from "../controllers/listing.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();

// Get all listings (with optional filtering)
router.get("/", listingController.queryAllListings);

// Get an authorized, versioned trust assessment for a listing
router.get("/:id/trust-assessment", listingController.queryTrustAssessment);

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

// Parse listing from natural language description
router.post(
  "/parse",
  authenticateTokenMiddleware,
  listingController.parseListingFromDescription
);

export default router;
