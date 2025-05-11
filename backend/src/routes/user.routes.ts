import express from "express";
import { addNewUser } from "../controllers/user.controller";

const router = express.Router();

// User routes
router.post("/addNewUser", addNewUser);

export default router;
