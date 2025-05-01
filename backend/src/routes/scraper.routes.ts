/**
 * Scraper endpoints.
 * Defines routes for testing and managing web scrapers.
 *
 * Endpoints:
 * - GET /scraper/facebook: Test Facebook group scraper
 */
import { Router } from "express";
import { scraperController } from "../controllers/scraper.controller";

const router = Router();

// Test Facebook scraper
router.get("/facebook", scraperController.facebookScraperWithApify);

export default router;
