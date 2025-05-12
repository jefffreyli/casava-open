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
    let existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      // If user exists, just return their info or a success message
      res.status(200).json({
        message: "User already exists.",
        user: {
          id: existingUser.id,
          email: existingUser.email,
          firstName: existingUser.firstName,
          lastName: existingUser.lastName,
        },
      });
      return;
    }

    // Create new user
    // Split name if available, otherwise use parts of email or defaults
    let firstName, lastName;
    if (name && typeof name === "string") {
      const nameParts = name.split(" ");
      firstName = nameParts[0];
      lastName = nameParts.slice(1).join(" ") || null;
    } else {
      firstName = email.split("@")[0];
      lastName = null;
    }

    const newUser = await prisma.user.create({
      data: {
        email,
        firstName: firstName,
        lastName: lastName,
      },
    });

    res.status(201).json({
      message: "User created successfully",
      user: {
        id: newUser.id, // CUID
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
      },
    });
  } catch (error) {
    logger.error("Signup/User creation error:", error);
    res
      .status(500)
      .json({ error: "Internal server error during user creation" });
  }
};
