import { Request, Response } from "express";
import { createLifetimeCheckoutSession } from "../services/checkout.service.js";

export const createCheckoutSession = async (req: Request, res: Response) => {
  try {
    const { userEmail } = req.body;
    if (!userEmail || typeof userEmail !== "string") {
      return res.status(400).json({ message: "userEmail is required" });
    }
    const url = await createLifetimeCheckoutSession(userEmail);
    return res.status(200).json({ url });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to create checkout session" });
  }
};
