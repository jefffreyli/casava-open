import express from "express";
import {
  addNewUser,
  getNotificationPreferences,
  updateNotificationPreferences,
} from "../controllers/user.controller.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

// User routes
router.post("/addNewUser", addNewUser);

// Notification preference routes (require authentication)
router.get(
  "/notification-preferences",
  authenticateTokenMiddleware,
  getNotificationPreferences
);
router.put(
  "/notification-preferences",
  authenticateTokenMiddleware,
  updateNotificationPreferences
);

// Add a test endpoint for debugging cookies
router.get("/test-cookies", (req, res) => {
  const cookies = req.cookies;
  const cookieNames = Object.keys(cookies || {});
  const authCookies = cookieNames.filter(
    (name) => name.includes("auth") || name.includes("session")
  );

  res.json({
    hasCookies: !!cookies && Object.keys(cookies).length > 0,
    cookieCount: Object.keys(cookies || {}).length,
    authCookies,
    headers: {
      origin: req.headers.origin,
      referer: req.headers.referer,
      cookie: req.headers.cookie ? "present" : "missing",
    },
  });
});

export default router;
