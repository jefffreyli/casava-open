import { Router } from "express";
import type { RequestHandler } from "express";
import { z } from "zod";
import sheets from "../config/google-sheets";
import logger from "../utils/logger";

const router = Router();

const waitlistSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
});

const waitlistHandler: RequestHandler = async (req, res, next) => {
  logger.info("Received waitlist request", {
    method: req.method,
    path: req.path,
    body: req.body,
  });

  try {
    const { firstName, lastName, email } = waitlistSchema.parse(req.body);
    logger.info("Processing waitlist submission", {
      firstName,
      lastName,
      email,
    });

    // Save to Google Sheets
    const spreadsheetId = process.env.GOOGLE_SHEETS_ID;
    const range = "Sheet1!A:D";

    if (!spreadsheetId) {
      logger.error("GOOGLE_SHEETS_ID is not set");
      throw new Error("Google Sheets configuration is missing");
    }

    logger.info("Appending to Google Sheets", { spreadsheetId, range });

    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: "RAW",
      requestBody: {
        values: [[new Date().toISOString(), firstName, lastName, email]],
      },
    });

    logger.info("Successfully saved to Google Sheets");
    res.status(201).json({
      message: "Successfully joined waitlist",
      data: { firstName, lastName, email },
    });
  } catch (error) {
    logger.error("Error in waitlist submission", { error });
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.errors[0].message });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
  }
};

router.post("/", waitlistHandler);

export default router;
