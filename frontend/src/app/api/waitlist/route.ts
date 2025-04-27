// src/app/api/waitlist/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// Define validation schema
const waitlistSchema = z.object({
  email: z.string().email("Invalid email address"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
});

// Define Google Sheets API client
import { google } from "googleapis";
import { JWT } from "google-auth-library";

// Google Sheets setup
const GOOGLE_SERVICE_ACCOUNT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const GOOGLE_PRIVATE_KEY = process.env.GOOGLE_PRIVATE_KEY?.replace(
  /\\n/g,
  "\n"
);
const GOOGLE_SHEETS_ID = process.env.GOOGLE_SHEETS_ID;

if (!GOOGLE_SERVICE_ACCOUNT_EMAIL || !GOOGLE_PRIVATE_KEY || !GOOGLE_SHEETS_ID) {
  console.error("Missing required environment variables for Google Sheets API");
}

// Initialize auth client
const getGoogleAuth = () => {
  return new JWT({
    email: GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: GOOGLE_PRIVATE_KEY,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
};

async function validateRequest(req: NextRequest) {
  // Simple protection without authentication
  // 1. Check if the request is coming from your domain (basic CSRF protection)
  const origin = req.headers.get("origin");

  // For the waitlist, we'll just do basic checks without full auth
  const allowedOrigins = [
    "http://localhost:3000",
    "https://www.mycasava.com",
    "https://mycasava.com"
  ];

  // Only validate origin when it's present (allows direct API calls during development)
  if (origin && !allowedOrigins.some(allowed => origin.startsWith(allowed))) {
    return { valid: false, reason: "Unauthorized origin" };
  }

  return { valid: true };
}

export async function POST(request: NextRequest) {
  // Basic request validation - simpler for waitlist API
  const validation = await validateRequest(request);
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        error: validation.reason || "Unauthorized request",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { email, firstName, lastName } = waitlistSchema.parse(body);
    const auth = getGoogleAuth();
    const sheets = google.sheets({ version: "v4", auth });
    const range = "Sheet1!A:D";
    await sheets.spreadsheets.values.append({
      spreadsheetId: GOOGLE_SHEETS_ID,
      range,
      valueInputOption: "RAW",
      requestBody: {
        values: [[new Date().toISOString(), firstName, lastName, email]],
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Successfully added to waitlist",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Waitlist API error:", error);

    // Handle validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 }
      );
    }

    // Handle other errors
    return NextResponse.json(
      {
        success: false,
        error: "Failed to add to waitlist",
      },
      { status: 500 }
    );
  }
}