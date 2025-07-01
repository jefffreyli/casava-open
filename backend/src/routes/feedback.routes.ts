import { Router } from "express";
import { feedbackController } from "../controllers/feedback.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();

// Public route - anyone can submit feedback
router.post("/", feedbackController.submitFeedback);

// Protected admin routes (for future admin dashboard)
router.get(
  "/",
  authenticateTokenMiddleware,
  feedbackController.getFeedbackList
);
router.get(
  "/:id",
  authenticateTokenMiddleware,
  feedbackController.getFeedbackById
);
router.put(
  "/:id/status",
  authenticateTokenMiddleware,
  feedbackController.updateFeedbackStatus
);

export default router;
