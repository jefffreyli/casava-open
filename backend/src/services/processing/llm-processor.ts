import { GoogleGenAI } from "@google/genai";
import logger from "../../utils/logger.js";
import {
  generateFacebookDumpPrompt,
  generateCraigslistPrompt,
} from "./prompts.js";
import { StandardizedListing } from "../../types/listing.types.js";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const LLM_MODEL = "gemini-1.5-flash";

function repairJson(jsonString: string): string {
  // Basic JSON repair - remove any non-JSON text before/after the array
  const arrayMatch = jsonString.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    return arrayMatch[0];
  }
  throw new Error("Could not find valid JSON array in response");
}

function repairAndParse(jsonString: string): any {
  try {
    return JSON.parse(jsonString);
  } catch (e) {
    logger.warn(
      "[LLMProcessor] Initial JSON parse failed. Attempting to repair..."
    );
    const repaired = repairJson(jsonString);
    return JSON.parse(repaired);
  }
}

export async function processRawItemWithLLM(
  rawItem: any,
  sourceCityNameContext?: string
): Promise<StandardizedListing | StandardizedListing[]> {
  const isFacebookDump =
    rawItem.rawFacebookDump && typeof rawItem.rawFacebookDump === "string";
  const prompt = isFacebookDump
    ? generateFacebookDumpPrompt(rawItem.rawFacebookDump, {
        groupUrl: rawItem.sourceUrl,
        sourceCityName:
          rawItem.sourceCityNameForProcessing || sourceCityNameContext,
        currentISODateTime: new Date().toISOString(),
        maxPostsToExtract: rawItem.maxPostsToExtract || 15,
      })
    : generateCraigslistPrompt(rawItem, {
        postTimeISO: rawItem.post_time_iso_scraped,
        postTimeText: rawItem.post_time_text_scraped,
        updatedTimeText: rawItem.updated_time_text_scraped,
        postUrl: rawItem.post_url,
        listingId: rawItem.id,
        availableDateHint: rawItem.available_date_hint_scraped,
        sourceCityName:
          rawItem.sourceCityNameForProcessing || sourceCityNameContext,
        currentISODateTime: new Date().toISOString(),
      });

  const response = await ai.models.generateContent({
    model: LLM_MODEL,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });

  const responseText =
    response.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!responseText) {
    throw new Error("No response from LLM API.");
  }

  return repairAndParse(responseText);
}
