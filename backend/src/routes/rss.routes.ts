import { Router } from "express";
import { createRssFeed, getRssFeed } from "../controllers/rss.controller.js";

const router = Router();

router.post("/create", createRssFeed);
router.get("/feed/:feedId", getRssFeed);

export default router;
