import express, { Router } from "express";
import { oauthController } from "../controllers/oauth.controller";

const router: Router = express.Router();

router.get("/authorize", oauthController.authorize);

// Token endpoint - POST /oauth/token
// Using urlencoded middleware specifically for this route as OAuth token endpoints
// typically expect application/x-www-form-urlencoded data
router.post(
  "/token",
  express.urlencoded({ extended: false }),
  oauthController.token
);

export default router;
