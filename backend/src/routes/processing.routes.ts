import { Router } from "express";
import { processScrapedListings } from "../controllers/processing.controller.js";

const router = Router();

router.post("/", processScrapedListings);

export default router;
