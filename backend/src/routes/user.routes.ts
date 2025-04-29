import express from "express";
import { addNewUser } from "../controllers/userController";

const router = express.Router();

router.post("/addNewUser", addNewUser);

export default router;
