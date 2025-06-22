import logger from "../../utils/logger.js";
import { GoogleGenAI } from "@google/genai";

export async function isSubletListing(
  rawPostData: string
): Promise<boolean> {

  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const LLM_MODEL = "gemini-1.5-flash";

  const prompt = `
    You are an expert real estate listing classifier. Your task is to determine if the following listing is OFFERING a place for rent or sublet.

    - If the listing is offering housing for rent, respond with ONLY the word "true".
    - If the listing is seeking housing, seeking a roommate, selling items, or anything other than offering housing, respond with ONLY the word "false".

    Here is the post data:
    ${rawPostData}
    `;

  logger.debug(`[SubletChecker] Raw post data: ${rawPostData}`);

  try {
    const response = await genAI.models.generateContent({
      model: LLM_MODEL,
      contents: [prompt],
    });
    const text = response.text;

    const isSublet = text?.toLowerCase().trim() === "true";

    logger.info(`[SubletChecker] isSublet listing: ${isSublet}`);

    return isSublet;
  } catch (error) {
    logger.error(
      `[SubletChecker] Gemini API call failed to check if post is a sublet listing.`,
      error
    );
    return false;
  }
}
