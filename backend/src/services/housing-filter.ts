// backend/src/services/housing-filter.ts
import { StandardizedListing } from "../types/listing.types.js";
import logger from "../utils/logger.js";
import { GoogleGenAI } from "@google/genai";

/**
 * Determines if a listing is a relevant housing sublet listing using Gemini.
 * Only keeps listings that are offering a place for rent (sublet).
 * Filters out non-housing posts, and posts from people looking for housing.
 *
 * @param listing The standardized listing to check
 * @returns A promise that resolves to a boolean indicating if the listing is relevant.
 */
export async function isRelevantHousingListing(
  listing: StandardizedListing
): Promise<boolean> {

  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const LLM_MODEL = "gemini-1.5-flash";

  const prompt = `
    You are an expert real estate listing classifier. Your task is to determine if the following listing is OFFERING a place for rent or sublet.

    - If the listing is offering housing for rent, respond with ONLY the word "true".
    - If the listing is seeking housing, seeking a roommate, selling items, or anything other than offering housing, respond with ONLY the word "false".

    Here is the listing:
    Title: ${listing.title}
    Description: ${listing.description}
    `;

  try {
    const response = await genAI.models.generateContent({
      model: LLM_MODEL,
      contents: [prompt],
    });
    const text = response.text;

    const isSublet = text?.toLowerCase().trim() === "true";

    logger.debug(
      `[HousingFilter] LLM classification for "${listing.title}" (ID: ${listing.sourceId}): ${isSublet} (Response: "${text}")`
    );

    logger.info(`[HousingFilter] isSublet listing: ${isSublet}`);

    return isSublet;
  } catch (error) {
    logger.error(
      `[HousingFilter] Gemini API call failed for listing ID ${listing.sourceId}:`,
      error
    );
    return false;
  }
}
