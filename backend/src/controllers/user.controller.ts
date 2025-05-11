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
        userType: undefined,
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

export const onboardUser: (
  req: Request,
  res: Response
) => Promise<void> = async (req, res) => {
  try {
    const { firstName, lastName, userType, email } = req.body;

    if (!email) {
      res.status(401).json({ error: "Email is required" });
      return;
    }

    // Update existing user
    const updatedUser = await prisma.user.update({
      where: { email },
      data: {
        firstName,
        lastName,
        userType,
        hasOnbarded: true,
      },
    });

    res.status(200).json({
      message: "User onboarded successfully",
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        userType: updatedUser.userType,
      },
    });
  } catch (error) {
    logger.error("Onboarding error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const checkOnboardingStatus: (
  req: Request,
  res: Response
) => Promise<void> = async (req, res) => {
  try {
    const { email } = req.query;

    if (!email) {
      res.status(401).json({ error: "Email is required" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: email as string },
      select: {
        hasOnboarded: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.status(200).json({ hasOnboarded: user.hasOnboarded });
  } catch (error) {
    logger.error("Check onboarding status error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
