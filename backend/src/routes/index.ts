/**
 * Central router registry.
 * Consolidates all route modules and attaches them to the main router.
 * Provides a single point for API route registration.
 *
 * Includes:
 * - References to individual route modules
 * - Base path configuration for API versioning
 * - Health check and basic info endpoints
 */
import { Router } from "express";
import listingRoutes from "./listing.routes";
import userRoutes from "./user.routes";
import scraperRoutes from "./scraper.routes";
import processingRoutes from "./processing.routes";

const router = Router();

// Register all route modules
router.use(`/listings`, listingRoutes);
router.use(`/user`, userRoutes);
router.use(`/scraper`, scraperRoutes);
router.use(`/process`, processingRoutes);

// Default route for API information
router.get("/", (req, res) => {
  res.json({
    name: "Casava API",
    documentation: "/api/docs",
    status: "available",
  });
});

export default router;
