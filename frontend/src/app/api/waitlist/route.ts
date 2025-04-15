// Next.js API route handler for /api/waitlist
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

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();

    // Validate form data
    const { email, firstName, lastName } = waitlistSchema.parse(body);

    // Initialize Google Sheets API
    const auth = getGoogleAuth();
    const sheets = google.sheets({ version: "v4", auth });

    // Define the range
    const range = "Sheet1!A:D";

    // Append the data to Google Sheets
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
