import { Router } from "express";
import { feedController } from "../controllers/feed.controller";
import { verifyBackendToken } from "../middleware/backendAuth.middleware";

const router = Router();

// Route to create a new feed
router.post("/", verifyBackendToken, feedController.createNewFeed);

// Route to get all feeds for a user
router.get("/", verifyBackendToken, feedController.getAllUserFeeds);

// Route to get a specific feed by its ID
router.get("/:feedId", verifyBackendToken, feedController.getFeedDetails);

// Route to update a feed
router.put("/:feedId", verifyBackendToken, feedController.updateUserFeed);

// Route to delete a feed
router.delete("/:feedId", verifyBackendToken, feedController.deleteUserFeed);

export default router;
