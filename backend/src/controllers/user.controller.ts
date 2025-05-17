// backend/src/controllers/user.controller.ts
import { Request, Response } from "express"; // Ensure these are the correct Express types
import { PrismaClient } from "@prisma/client";
import logger from "../utils/logger.js";

const prisma = new PrismaClient();

// Explicitly type req and res if not already done by a higher-level type
export const addNewUser: (
  req: Request, // Consider using express.Request if there's ambiguity
  res: Response // Consider using express.Response
) => Promise<void> = async (req, res) => {
  // The return type is Promise<void>
  try {
    const { email, name: requestName } = req.body;

    if (!email) {
      // No explicit return here, but res.status().json() sends response and effectively ends.
      res.status(400).json({ error: "Email is required" });
      return; // Add an explicit return to satisfy Promise<void> more clearly
    }

    let existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      res.status(200).json({
        message: "User already exists.",
        user: {
          id: existingUser.id,
          email: existingUser.email,
          name: existingUser.name,
          image: existingUser.image,
          emailVerified: existingUser.emailVerified,
        },
      });
      return; // Add explicit return
    }

    const nameForDb =
      requestName && typeof requestName === "string"
        ? requestName
        : email.split("@")[0];

    const newUser = await prisma.user.create({
      data: {
        email,
        name: nameForDb,
      },
    });

    res.status(201).json({
      message: "User created successfully",
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        image: newUser.image,
        emailVerified: newUser.emailVerified,
      },
    });
    return; // Add explicit return
  } catch (error) {
    logger.error("Signup/User creation error:", error);
    // This path sends a response and then the function ends.
    res
      .status(500)
      .json({ error: "Internal server error during user creation" });
    return; // Add explicit return
  }
  // It's good practice to ensure all paths lead to a response or an explicit throw
  // If there was a path that didn't call res.send/json/etc., and didn't return,
  // that could also lead to issues, but your structure looks like it covers paths.
};
