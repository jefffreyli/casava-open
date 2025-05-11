import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import logger from "../utils/logger";

const prisma = new PrismaClient();

export const addNewUser: (
  req: Request,
  res: Response
) => Promise<void> = async (req, res) => {
  try {
    const { email, name } = req.body;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      res.status(400).json({ error: "User already exists" });
      return;
    }

    // Create new user
    const newUser = await prisma.user.create({
      data: {
        email,
        firstName: undefined,
        lastName: undefined,
      },
    });

    res.status(201).json({
      message: "User created successfully",
      user: {
        id: newUser.id,
        email: newUser.email,
      },
    });
  } catch (error) {
    logger.error("Signup error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
