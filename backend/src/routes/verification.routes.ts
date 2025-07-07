import express from "express";
import { verificationController } from "../controllers/verification.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

// All verification routes require authentication
router.use(authenticateTokenMiddleware);

// Send SMS verification code
router.post(
  "/send-code",
  verificationController.sendVerificationCode.bind(verificationController)
);

// Verify phone number with SMS code
router.post(
  "/verify-phone",
  verificationController.verifyPhoneNumber.bind(verificationController)
);

// Get verification status
router.get(
  "/status",
  verificationController.getVerificationStatus.bind(verificationController)
);

export default router;
