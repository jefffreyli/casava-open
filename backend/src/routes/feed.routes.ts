import { Router } from "express";
import { feedController } from "../controllers/feed.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();

// Route to create a new feed
router.post("/", authenticateTokenMiddleware, feedController.createNewFeed);

// Route to get all feeds for a user
router.get("/", authenticateTokenMiddleware, feedController.getAllUserFeeds);

// Route to get a specific feed by its ID
router.get(
  "/:feedId",
  authenticateTokenMiddleware,
  feedController.getFeedDetails
);

// Route to update a feed
router.put(
  "/:feedId",
  authenticateTokenMiddleware,
  feedController.updateUserFeed
);

// Route to delete a feed
router.delete(
  "/:feedId",
  authenticateTokenMiddleware,
  feedController.deleteUserFeed
);

export default router;
