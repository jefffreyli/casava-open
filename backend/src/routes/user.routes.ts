import express from "express";
import {
  addNewUser,
  onboardUser,
  checkOnboardingStatus,
} from "../controllers/user.controller";

const router = express.Router();

router.post("/addNewUser", addNewUser);
router.post("/onboardUser", onboardUser);
router.get("/checkOnboardingStatus", checkOnboardingStatus);

export default router;
