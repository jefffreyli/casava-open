import { Router, Request, Response } from "express";
import { z } from "zod";
import prisma from "../config/database";

const router = Router();

const waitlistSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email } = waitlistSchema.parse(req.body);

    // Check if email already exists
    const existingUser = await prisma.waitlist.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(400).json({ error: "Email already registered" });
    }

    // Insert new waitlist entry
    await prisma.waitlist.create({
      data: {
        firstName,
        lastName,
        email,
      },
    });

    res.status(201).json({ message: "Successfully joined waitlist" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error("Error processing waitlist submission:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
