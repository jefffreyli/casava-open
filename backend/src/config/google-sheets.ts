import { google } from "googleapis";
import { JWT } from "google-auth-library";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

if (!process.env.GOOGLE_PRIVATE_KEY) {
  throw new Error("GOOGLE_PRIVATE_KEY is not set");
}

// Initialize auth client
const auth = new JWT({
  email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});

// Initialize sheets client
const sheets = google.sheets({ version: "v4", auth });

export default sheets;
