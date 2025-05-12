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
import processingRoutes from "./processing.routes";
import scraperRoutes from "./scraper.routes";
import userRoutes from "./user.routes";
import rssRoutes from "./rss.routes";
import feedRoutes from "./feed.routes"; // Import new feed routes
import oauthRouter from "./oauth.routes";

const router = Router();

router.use("/listings", listingRoutes);
router.use("/processing", processingRoutes);
router.use("/scraper", scraperRoutes);
router.use("/user", userRoutes);
router.use("/rss", rssRoutes);
router.use("/feeds", feedRoutes);
router.use("/oauth2", oauthRouter);
export default router;
