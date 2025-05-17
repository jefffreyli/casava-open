import { Router } from "express";
import { scraperController } from "../controllers/scraper.controller.js";

const router = Router();

// router.get("/craigslist", scraperController.getAndSaveCraigslistListings);
router.get("/facebook", scraperController.facebookScraperWithApify);

export default router;
