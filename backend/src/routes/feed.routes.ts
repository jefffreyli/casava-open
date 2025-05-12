import { Router, RequestHandler } from "express";
import { feedController } from "../controllers/feed.controller";
import { authenticateToken } from "../middleware/auth.middleware";

const router = Router();

// Route to create a new feed
router.post("/", authenticateToken, feedController.createNewFeed);

// Route to get all feeds for a user
router.get("/", authenticateToken, feedController.getAllUserFeeds);

// Route to get a specific feed by its ID
router.get("/:feedId", authenticateToken, feedController.getFeedDetails);

// Route to update a feed
router.put("/:feedId", authenticateToken, feedController.updateUserFeed);

// Route to delete a feed
router.delete("/:feedId", authenticateToken, feedController.deleteUserFeed);

export default router;
