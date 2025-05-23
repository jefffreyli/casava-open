import {
  StandardizedListing,
  ContactMethod,
  Address,
  ListingIntent,
  ListingSource,
} from "../types/listing.types.js";
import logger from "../utils/logger.js";
import { z } from "zod";
import crypto from "crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { OpenAI } from "openai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
// const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const LLM_MODEL = "gemini-1.5-flash";

// Address schema
export const addressSchema = {
  type: Type.OBJECT,
  properties: {
    street: { type: Type.STRING },
    city: { type: Type.STRING },
    state: { type: Type.STRING },
    postalCode: { type: Type.INTEGER },
    country: { type: Type.STRING },
  },
  required: ["street", "city", "state", "postalCode", "country"],
  propertyOrdering: ["street", "city", "state", "postalCode", "country"],
};

// Standardized listing schema
export const listingSchema = {
  type: Type.OBJECT,
  properties: {
    casavaId: { type: Type.STRING },
    sourceId: { type: Type.STRING },
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    address: addressSchema,
    price: { type: Type.NUMBER },
    availableFrom: { type: Type.STRING, format: "date-time" },
    availableTo: { type: Type.STRING, format: "date-time" },
    rooms: { type: Type.INTEGER },
    bathrooms: { type: Type.INTEGER },
    amenities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    contactMethod: {
      type: Type.STRING,
      enum: Object.values(ContactMethod),
    },
    images: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    parking: { type: Type.BOOLEAN },
    genderPreference: { type: Type.STRING },
    postTime: { type: Type.STRING, format: "date-time" },
    postUrl: { type: Type.STRING },
    source: {
      type: Type.STRING,
      enum: Object.values(ListingSource),
    },
    intent: {
      type: Type.STRING,
      enum: Object.values(ListingIntent),
    },
    userId: { type: Type.STRING },
    feedId: { type: Type.STRING },
  },
  required: [
    "casavaId",
    "sourceId",
    "title",
    "description",
    "address",
    "price",
    "rooms",
    "bathrooms",
    "amenities",
    "contactMethod",
    "images",
    "parking",
    "genderPreference",
    "postTime",
    "postUrl",
    "source",
    "intent",
    "userId",
    "feedId",
  ],
  propertyOrdering: [
    "casavaId",
    "sourceId",
    "title",
    "description",
    "address",
    "price",
    "availableFrom",
    "availableTo",
    "rooms",
    "bathrooms",
    "amenities",
    "contactMethod",
    "images",
    "parking",
    "genderPreference",
    "postTime",
    "postUrl",
    "source",
    "intent",
    "userId",
    "feedId",
  ],
};

export async function processListingService(
  raw: any,
  sourceCityNameContext?: string
): Promise<StandardizedListing> {
  const listingSourceId = raw.id || raw.sourceId || raw.post_url;
  logger.info(
    `[ProcessingService] Starting LLM processing for listing source ID: ${listingSourceId}, URL: ${raw.post_url}, CityContext: ${sourceCityNameContext}`
  );

  try {
    const todayForPrompt = new Date().toISOString();
    const prompt = generatePrompt(raw, {
      postTimeISO: raw.post_time_iso_scraped,
      postTimeText: raw.post_time_text_scraped,
      updatedTimeText: raw.updated_time_text_scraped,
      postUrl: raw.post_url,
      listingId: listingSourceId,
      availableDateHint: raw.available_date_hint_scraped,
      sourceCityName: raw.sourceCityNameForProcessing || sourceCityNameContext,
      currentISODateTime: todayForPrompt,
    });
    logger.debug(
      `[ProcessingService] Generated LLM prompt for ${raw.post_url}`
    );

    logger.info(
      `[ProcessingService] Sending request to LLM API for ${raw.post_url}...`
    );
    const response = await ai.models.generateContent({
      model: LLM_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: listingSchema,
      },
    });

    // const response = await openai.chat.completions.create({
    //   model: "gpt-4o-mini",
    //   messages: [{ role: "user", content: prompt }],
    //   response_format: { type: "json_object" },
    // });

    const responseText = response.text;
    // const responseText = response.choices[0].message.content;
    if (!responseText) {
      throw new Error(`No response from LLM API for ${raw.post_url}`);
    }
    logger.debug(
      `[ProcessingService] Received response from LLM API for ${raw.post_url}`
    );

    try {
      const parsedData = JSON.parse(responseText);

      logger.info(
        `[ProcessingService] Successfully parsed listing data for ${raw.post_url}`
      );
      return parsedData as StandardizedListing;
    } catch (parseError: unknown) {
      logger.error(
        `[ProcessingService] Failed to parse LLM response for ${
          raw.post_url
        }: ${
          parseError instanceof Error ? parseError.message : "Unknown error"
        }`
      );
      throw new Error(
        `Failed to parse or validate LLM response for ${raw.post_url}: ${
          parseError instanceof Error ? parseError.message : "Unknown error"
        }`
      );
    }
  } catch (error) {
    logger.error(
      `[ProcessingService] Failed to process listing ${raw.post_url} with LLM`,
      error
    );
    throw error;
  }
}

export async function batchProcessListings(
  rawListings: any[],
  batchSize: number = 5,
  userId: string,
  feedId: string,
  sourceCityName: string
): Promise<StandardizedListing[]> {
  logger.info(
    `[ProcessingService] Starting batch processing of ${rawListings.length} listings for feed ${feedId}, user ${userId}, city ${sourceCityName} with batch size ${batchSize}`
  );
  const standardizedListings: StandardizedListing[] = [];
  const failedListings: { listingUrl: string; error: string }[] = [];

  for (let i = 0; i < rawListings.length; i += batchSize) {
    const batch = rawListings.slice(i, i + batchSize);
    logger.info(
      `[ProcessingService] Processing batch ${i / batchSize + 1} of ${Math.ceil(
        rawListings.length / batchSize
      )} for feed ${feedId}`
    );

    try {
      const batchResults = await Promise.allSettled(
        batch.map((listing) => {
          const listingWithContext = {
            ...listing,
            feedIdForProcessing: listing.feedIdForProcessing || feedId,
            userIdForProcessing: listing.userIdForProcessing || userId,
            sourceCityNameForProcessing:
              listing.sourceCityNameForProcessing || sourceCityName,
          };
          return processListingService(listingWithContext, sourceCityName);
        })
      );

      batchResults.forEach((result, index) => {
        const originalListingUrl =
          batch[index]?.post_url || `unknown_url_in_batch_index_${index}`;
        if (result.status === "fulfilled") {
          standardizedListings.push({
            ...result.value,
            userId: result.value.userId || userId,
            feedId: result.value.feedId || feedId,
          });
          logger.debug(
            `[ProcessingService] Successfully processed listing ${originalListingUrl} in batch for feed ${feedId}`
          );
        } else {
          logger.error(
            `[ProcessingService] Failed to process listing ${originalListingUrl} in batch for feed ${feedId}:`,
            {
              reason:
                result.reason instanceof Error
                  ? result.reason.message
                  : result.reason,
            }
          );
          failedListings.push({
            listingUrl: originalListingUrl,
            error:
              result.reason instanceof Error
                ? result.reason.message
                : "Unknown error during single listing processing in batch",
          });
        }
      });
    } catch (error) {
      logger.error(
        `[ProcessingService] Critical error during batch processing ${
          i / batchSize + 1
        } for feed ${feedId}:`,
        error
      );
      batch.forEach((listing) => {
        failedListings.push({
          listingUrl: listing.post_url || "unknown_url_in_failed_batch",
          error:
            error instanceof Error
              ? error.message
              : "Batch setup/execution error",
        });
      });
    }
  }

  logger.info(
    `[ProcessingService] Completed batch processing for feed ${feedId}. Successfully processed ${standardizedListings.length} of ${rawListings.length} listings. Failed: ${failedListings.length}`
  );
  if (failedListings.length > 0) {
    logger.warn(
      `[ProcessingService] Summary of failed listings for feed ${feedId}:`,
      {
        count: failedListings.length,
        failures: failedListings,
      }
    );
  }
  return standardizedListings;
}

function generatePrompt(
  raw: any,
  requiredFields: {
    postTimeISO?: string;
    postTimeText?: string;
    updatedTimeText?: string;
    postUrl: string;
    listingId: string;
    availableDateHint?: string;
    sourceCityName?: string;
    currentISODateTime: string;
  }
): string {
  const today = new Date(requiredFields.currentISODateTime)
    .toISOString()
    .split("T")[0];
  const nextYearDate = new Date(requiredFields.currentISODateTime);
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split("T")[0];

  const rawDataSummary = {
    scrapedListingTitle: raw.title,
    scrapedPriceString: raw.price,
    scrapedLocationHint: raw.location,
    scrapedSearchPageDescription: raw.initialDescription
      ? raw.initialDescription.substring(0, 200) + "..."
      : "N/A",
    scrapedDetailPageFullText: raw.description,
    prioritizedScrapedPostTimeISO: requiredFields.postTimeISO,
    prioritizedScrapedPostTimeText: requiredFields.postTimeText,
    prioritizedScrapedUpdatedTimeText: requiredFields.updatedTimeText,
    prioritizedScrapedAvailabilityHint: requiredFields.availableDateHint,
    scrapedImages: raw.images,
    scrapedJsonLD: raw.jsonDataFromDetail,
    sourceCityNameFromScraper: requiredFields.sourceCityName,
    currentISODateTimeForRelativeCalc: requiredFields.currentISODateTime,
  };

  return `
You are an expert data standardization system for Craigslist sublet listings. Your task is to meticulously extract and transform raw listing data into a structured JSON object.

IMPORTANT: Your response must be a single, valid JSON object. Do not include any markdown formatting, code blocks, or explanations. The response will be parsed directly with JSON.parse().

Current Date/Time for relative calculations: ${
    requiredFields.currentISODateTime
  }
Source City Context: ${requiredFields.sourceCityName || "Not provided"}

Raw Data Summary (use this as primary source for extraction):
${JSON.stringify(rawDataSummary, null, 2)}

Key Information to Prioritize (MUST BE INCLUDED IN YOUR RESPONSE):
- Listing ID (sourceId): "${requiredFields.listingId}"
- Post URL: "${requiredFields.postUrl}"

Extraction Instructions:
1.  postTime (ISO 8601 string YYYY-MM-DDTHH:mm:ssZ):
    * HIGHEST PRIORITY: If "prioritizedScrapedPostTimeISO" ("${
      requiredFields.postTimeISO || "N/A"
    }") is a valid ISO 8601 date, use it directly.
    * NEXT PRIORITY: If "prioritizedScrapedPostTimeText" (e.g., "${
      requiredFields.postTimeText || "N/A"
    }") or "prioritizedScrapedUpdatedTimeText" (e.g., "${
    requiredFields.updatedTimeText || "N/A"
  }") contains relative time (e.g., "posted 2 days ago", "updated 3 hours ago"), calculate the absolute ISO 8601 datetime based on "currentISODateTimeForRelativeCalc" ("${
    requiredFields.currentISODateTime
  }"). If both "posted" and "updated" texts are available, prefer the "updated" text for freshness. If it's a specific date/time like "May 18, 10:00 AM", parse that.
    * If above are missing/unhelpful, extract from "scrapedJsonLD.datePosted" or "scrapedJsonLD.dateModified".
    * LAST RESORT: Use "${requiredFields.currentISODateTime}".
2.  title: Create a concise, descriptive title (max 100 chars). Base on "scrapedListingTitle" and "scrapedDetailPageFullText".
3.  description: Summarize "scrapedDetailPageFullText" (max 500 chars). Remove PII (phone, email) and redundant phrases like "QR Code Link to This Post".
4.  price: Convert "scrapedPriceString" to a **number**. Remove currency symbols, commas. If "free" or no price, use 0.
5.  availableFrom (YYYY-MM-DD string):
    * Parse "prioritizedScrapedAvailabilityHint" ("${
      requiredFields.availableDateHint || "No explicit hint"
    }"). Handle "available now", "June 2nd", "move-in date: YYYY-MM-DD". If "now", use "${today}".
    * Else, check "scrapedJsonLD.availabilityStarts".
    * Else, extract from "scrapedDetailPageFullText".
    * LAST RESORT: "${today}".
6.  availableTo (YYYY-MM-DD string):
    * Parse "prioritizedScrapedAvailabilityHint".
    * Else, check "scrapedJsonLD.availabilityEnds".
    * Else, extract from "scrapedDetailPageFullText" (e.g., "3 month sublet" from availableFrom).
    * LAST RESORT: "${nextYearStr}".
7.  address (Object: street, city, state, postalCode (as string), country):
    * city: STRONGLY PREFER "sourceCityNameFromScraper" ("${
      requiredFields.sourceCityName || "N/A"
    }") if "scrapedLocationHint" ("${
    raw.location || "N/A"
  }") is vague (e.g. "downtown", "U-District") or if "scrapedJsonLD.address.addressLocality" is missing/different. If "scrapedLocationHint" is a specific city name that matches "sourceCityNameFromScraper", use it. Otherwise, use "sourceCityNameFromScraper".
    * state: Infer from "sourceCityNameFromScraper" or "scrapedJsonLD.address.addressRegion".
    * street: Extract from "scrapedDetailPageFullText" or "scrapedJsonLD.address.streetAddress".
    * postalCode: Extract as a **STRING** from "scrapedDetailPageFullText" or "scrapedJsonLD.address.postalCode".
    * Defaults: street: "Not specified", city: (use derived city or "Unknown City"), state: (use derived state or "N/A"), postalCode: "00000", country: "USA".
8.  rooms: Number of bedrooms. Extract from text or "scrapedJsonLD.numberOfRooms". Default 1.
9.  bathrooms: Number of bathrooms. Extract from text. Default 1.
10. amenities: Array of strings. Extract from text and "scrapedJsonLD.amenityFeature".
11. contactMethod: Best guess (PHONE, EMAIL, TEXT, MESSENGER, OTHER). Default OTHER.
12. images: Use "scrapedImages". Ensure it's an array of valid URLs. Default [].
13. parking: Boolean. True if parking is clearly available/included. Default false.
14. genderPreference: E.g., "Female only", "Any". Default "N/A".
15. intent: "OFFERING" or "LOOKING". Default "OFFERING".
16. source: This MUST be "craigslist".

REQUIRED JSON OUTPUT FORMAT (Return ONLY this JSON object, no other text):
{
  "id": "${requiredFields.listingId}",
  "sourceId": "${requiredFields.listingId}",
  "title": "Concise Title",
  "description": "Neutral summary.",
  "address": { "street": "123 Sublet Lane", "city": "Derived City", "state": "Derived State", "postalCode": "98102", "country": "USA" },
  "price": 1200,
  "availableFrom": "YYYY-MM-DD",
  "availableTo": "YYYY-MM-DD",
  "rooms": 1,
  "bathrooms": 1,
  "amenities": ["Furnished", "Washer/Dryer"],
  "contactMethod": "EMAIL",
  "images": ["https://example.com/image.jpg"],
  "parking": true,
  "genderPreference": "Any",
  "postTime": "YYYY-MM-DDTHH:mm:ssZ",
  "postUrl": "${requiredFields.postUrl}",
  "intent": "OFFERING",
  "source": "craigslist",
  "userId": "", 
  "feedId": ""
}`;
}
