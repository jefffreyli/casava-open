import { Router, RequestHandler } from "express";
import { feedController } from "../controllers/feed.controller";
import { authenticateToken } from "../middleware/auth.middleware";

const router = Router();

// Route to create a new feed
router.post("/", feedController.createNewFeed);

// Route to get all feeds for a user
router.get("/", feedController.getAllUserFeeds);

// Route to get a specific feed by its ID
router.get("/:feedId", feedController.getFeedDetails);

// Route to update a feed
router.put("/:feedId", feedController.updateUserFeed);

// Route to delete a feed
router.delete("/:feedId", feedController.deleteUserFeed);

export default router;
