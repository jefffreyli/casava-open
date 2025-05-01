import { Router } from "express";
import { scraperController } from "../controllers/scraper.controller";

const router = Router();

router.get("/facebook", scraperController.facebookScraperWithApify);

export default router;
