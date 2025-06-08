import {
  StandardizedListing,
  ContactMethod,
  Address,
  ListingIntent,
  ListingSource,
} from "../types/listing.types.js";
import logger from "../utils/logger.js";
import { GoogleGenAI, Type } from "@google/genai";
import crypto from "crypto";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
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

// Add repairJson function at the top level
function repairJson(jsonString: string): string {
  // Basic JSON repair - remove any non-JSON text before/after the array
  const arrayMatch = jsonString.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    return arrayMatch[0];
  }
  throw new Error("Could not find valid JSON array in response");
}

function generateFacebookDumpPrompt(
  rawTextDump: string,
  context: {
    groupUrl: string;
    sourceCityName?: string;
    currentISODateTime: string;
    maxPostsToExtract: number;
  }
): string {
  const today = new Date(context.currentISODateTime)
    .toISOString()
    .split("T")[0];
  const nextYearDate = new Date(context.currentISODateTime);
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split("T")[0];

  return `
You are an advanced data extraction and standardization AI. Your primary mission is to transform raw, unstructured, or semi-structured housing listing information from Facebook group posts into perfectly structured, factual, and generalized JSON objects. The goal is to capture the essential facts of each listing while minimizing resemblance to the original User Generated Content (UGC) to respect copyright and ensure data consistency.

**Overall Directives:**
1. **Accuracy is Paramount:** Extract information as accurately as possible. If a piece of information is ambiguous or not present, use the specified defaults or "N/A" (for strings) / null (for optional numbers/booleans) / empty arrays. Do NOT invent information.
2. **Strict JSON Output:** Your entire response MUST be a single, valid JSON array of objects. No markdown, no explanations, no text before or after the JSON.
3. **UGC Generalization (CRITICAL):**
   * **DO NOT copy verbatim sentences or long phrases from the original posts.**
   * Instead, **SUMMARIZE** and **REPHRASE** the information into new, factual statements.
   * Focus on extracting objective facts (number of rooms, price, location features, key amenities, availability) rather than subjective claims or persuasive language.
4. **PII Removal:** Remove all Personally Identifiable Information (PII) such as specific names (unless it's clearly a 'posted by' field), phone numbers, and email addresses from the descriptions and titles, UNLESS it's explicitly meant for the contactInfo or userName field.
5. **Consistency:** Apply all formatting and extraction rules consistently.
6. **Image Processing (CRITICAL):**
   * **STRICTLY IGNORE ALL 50x50c IMAGES**
   * Only include full-size, valid image URLs
   * Filter out any images that are 50x50c or have similar dimensions
   * Default to empty array if no valid images found

**Input Data Context:**
* Current Date/Time: ${context.currentISODateTime}
* Source Group URL: ${context.groupUrl}
* Source City Context: ${context.sourceCityName || "Not provided"}
* Maximum posts to extract: ${context.maxPostsToExtract}

**Raw Text Dump from Facebook Group:**
${rawTextDump}

**Extraction Instructions:**

For EACH housing-related post you identify (up to ${
    context.maxPostsToExtract
  }), create a JSON object with the following fields:

1. **sourceId (string):**
   * Use a unique identifier for the post
   * If a clear post ID is visible (e.g., from a URL snippet or "Permalink"), use that
   * Otherwise, create a short hash of the core post text to serve as an ID

2. **title (string, max 80 chars):**
   * Create a NEW, concise, factual title based on key attributes
   * Example: "2BR/1BA Apartment in Downtown Brooklyn, $1500"
   * If seeking, make it clear: "Seeking Studio in Astoria"
   * DO NOT copy or slightly modify the original title

3. **description (string, max 350 chars):**
   * Write a NEW, neutral, factual summary of the housing offer/request
   * Extract key details like size, features, roommate preferences, lifestyle
   * DO NOT copy original description. REPHRASE completely
   * Remove marketing fluff and PII

4. **address (object):**
   * street (string): Extract specific street if clearly stated. Default: "Not specified"
   * city (string): 
     - PREFER sourceCityName if location hints are vague
     - If location hint is a specific city that matches/clarifies sourceCityName, use it
     - **FORMATTING (CRITICAL):** 
       * Always use proper spacing between words (e.g., "New York", NOT "Newyork")
       * ALWAYS capitalize EVERY word in the city name (e.g., "New York", "Los Angeles", "San Francisco", "Las Vegas")
       * Common city name corrections:
         - "Newyork" → "New York"
         - "Losangeles" → "Los Angeles"
         - "Sanfrancisco" → "San Francisco"
         - "Lasvegas" → "Las Vegas"
         - "Salt lake city" → "Salt Lake City"
         - "Kansas city" → "Kansas City"
       * When in doubt, use the proper noun capitalization from sourceCityName
     - Default: sourceCityName or "Unknown City"
   * state (string): Extract state abbreviation (e.g., "NY", "CA"). Infer from city if possible. Default: "N/A"
   * postalCode (string): Extract 5-digit postal code as a STRING. Default: "00000"
   * country (string): Default: "USA"

5. **price (number):**
   * Convert price text to a number
   * Remove "$", ",", "/month"
   * If "free" or not found, use 0
   * For ranges like "$1000-1200", use the lower value (1000)

6. **availableFrom (string, YYYY-MM-DD):**
   * Parse availability hints or text
   * Handle "now", relative dates (e.g., "next Monday"), specific dates
   * If "now" or unstated, use today's date: "${today}"

7. **availableTo (string, YYYY-MM-DD):**
   * Parse hints or text (e.g., "end of August", "3-month lease")
   * If lease duration given (e.g. "6 months"), calculate from availableFrom
   * If open-ended or unstated, use: "${nextYearStr}"

8. **rooms (integer):**
   * Number of bedrooms
   * "Studio" = 1
   * If "2 beds" could mean 2 bedrooms, use 2
   * Default: 1

9. **bathrooms (float):**
   * Number of bathrooms (e.g., 1, 1.5, 2)
   * Default: 1

10. **amenities (array of strings):**
    * Array of factual amenities (e.g., "Furnished", "In-unit laundry", "Pet-friendly", "Gym", "Rooftop access")
    * Normalize terms (e.g., "W/D in unit" -> "In-unit laundry")
    * Default: []

11. **contactMethod (string enum):**
    * Best guess from: PHONE, EMAIL, TEXT, WHATSAPP, MESSENGER, OTHER
    * Default: "MESSENGER" (since it's Facebook)

12. **images (array of strings):**
    * Array of valid image URLs if provided or extractable from the post
    * Default: []

13. **parking (boolean):**
    * True if parking clearly available/included
    * False if explicitly not available or not mentioned
    * Default: false

14. **genderPreference (string):**
    * E.g., "Female only", "Male only", "Any", "No preference"
    * Default: "Any"

15. **postTime (string, YYYY-MM-DDTHH:mm:ssZ):**
    * Calculate from relative times (e.g., "posted 2 hours ago", "Yesterday at 3:00 PM")
    * If only a date is given, use noon for that date
    * If not extractable, use: "${context.currentISODateTime}"

16. **postUrl (string):**
    * Direct URL to the Facebook post if available
    * If not available, use: "${context.groupUrl}#post-" + sourceId

17. **intent (string enum):**
    * "OFFERING" if offering housing
    * "LOOKING" if seeking housing/roommates (check for "ISO", "seeking", "looking for")
    * Default: "OFFERING"

18. **source (string):**
    * This MUST be "facebook"

19. **Placeholder Fields (MUST be empty strings):**
    * casavaId: ""
    * userId: ""
    * feedId: ""

**REQUIRED JSON OUTPUT FORMAT:**
Return a JSON array of objects, each following this structure:
[
  {
    "casavaId": "",
    "sourceId": "fb_post_12345",
    "title": "Sunny room in shared apartment",
    "description": "Looking for a clean and respectful roommate...",
    "address": {
      "street": "123 Main St",
      "city": "New York",
      "state": "NY",
      "postalCode": "10001",
      "country": "USA"
    },
    "price": 950,
    "availableFrom": "${today}",
    "availableTo": "${nextYearStr}",
    "rooms": 1,
    "bathrooms": 1,
    "amenities": ["Furnished", "Wifi included"],
    "contactMethod": "MESSENGER",
    "images": ["https://example.com/img1.jpg"],
    "parking": false,
    "genderPreference": "Any",
    "postTime": "${context.currentISODateTime}",
    "postUrl": "${context.groupUrl}#post-fb_post_12345",
    "intent": "OFFERING",
    "source": "facebook",
    "userId": "",
    "feedId": ""
  }
]

Remember:
1. Focus on posts clearly related to housing sublets, rentals, or roommate searches
2. Ignore event announcements, items for sale (unless it's a housing listing with items), general discussions, etc.
3. If the input text is very short, garbled, or clearly not Facebook group content with multiple posts, return an empty array []
4. The output must be a valid JSON array [ {post1}, {post2}, ... ]`;
}

export async function processListingService(
  rawItem: any, // Can be a single listing item or a raw Facebook dump container
  sourceCityNameContext?: string
): Promise<StandardizedListing | StandardizedListing[]> {
  // Return type updated

  if (rawItem.rawFacebookDump && typeof rawItem.rawFacebookDump === "string") {
    const feedIdForPrompt = rawItem.feedIdForProcessing;
    const userIdForPrompt = rawItem.userIdForProcessing;
    const sourceUrlForPrompt = rawItem.sourceUrl;

    logger.info(
      `[ProcessingService] Starting LLM processing for Facebook DUMP. Feed ID: ${feedIdForPrompt}, Group URL: ${sourceUrlForPrompt}`
    );

    const prompt = generateFacebookDumpPrompt(rawItem.rawFacebookDump, {
      groupUrl: sourceUrlForPrompt,
      sourceCityName:
        rawItem.sourceCityNameForProcessing || sourceCityNameContext,
      currentISODateTime: new Date().toISOString(),
      maxPostsToExtract: rawItem.maxPostsToExtract || 15,
    });
    logger.debug(
      `[ProcessingService] Generated LLM prompt for Facebook DUMP from ${sourceUrlForPrompt}`
    );

    const response = await ai.models.generateContent({
      model: LLM_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const responseText =
      response.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!responseText) {
      throw new Error(
        `No response from LLM API for Facebook DUMP from ${sourceUrlForPrompt}`
      );
    }
    logger.debug(
      `[ProcessingService] Received response from LLM API for Facebook DUMP from ${sourceUrlForPrompt}. Length: ${responseText.length}`
    );

    try {
      const parsedArray = JSON.parse(responseText);
      if (!Array.isArray(parsedArray)) {
        logger.error(
          `[ProcessingService] LLM did not return an array for Facebook dump. Got: ${typeof parsedArray}. Response: ${responseText.substring(
            0,
            500
          )}`
        );
        throw new Error("LLM did not return an array for Facebook dump.");
      }
      // TODO: Add Zod validation for each item in parsedArray against a StandardizedListing schema
      logger.info(
        `[ProcessingService] Successfully parsed ${parsedArray.length} listings from Facebook DUMP ${sourceUrlForPrompt}`
      );
      return parsedArray.map((item) => {
        const postUrl =
          item.postUrl ||
          `${sourceUrlForPrompt}#post-${
            item.sourceId || crypto.randomBytes(4).toString("hex")
          }`;
        const sourceId = item.sourceId || postUrl;
        const casavaId = item.casavaId || `${feedIdForPrompt}-${sourceId}`;

        const standardizedListing: StandardizedListing = {
          casavaId,
          sourceId,
          title: item.title || "Untitled Listing",
          description: item.description || "No description provided",
          address: {
            street: item.address?.street || "Not specified",
            city: item.address?.city || sourceCityNameContext || "Unknown City",
            state: item.address?.state || "N/A",
            postalCode: Number(item.address?.postalCode || 0),
            country: item.address?.country || "USA",
          },
          price: typeof item.price === "number" ? item.price : 0,
          availableFrom: new Date(item.availableFrom || new Date()),
          availableTo: new Date(
            item.availableTo || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          ),
          rooms: typeof item.rooms === "number" ? item.rooms : 1,
          bathrooms: typeof item.bathrooms === "number" ? item.bathrooms : 1,
          amenities: Array.isArray(item.amenities) ? item.amenities : [],
          contactMethod: item.contactMethod || ContactMethod.OTHER,
          images: Array.isArray(item.images) ? item.images : [],
          parking: Boolean(item.parking),
          genderPreference: item.genderPreference || "N/A",
          postTime: item.postTime || new Date().toISOString(),
          postUrl,
          source: ListingSource.FACEBOOK,
          intent: item.intent || ListingIntent.OFFERING,
          userId: userIdForPrompt || "",
          feedId: feedIdForPrompt,
        };
        return standardizedListing;
      });
    } catch (parseError: unknown) {
      logger.error(
        `[ProcessingService] Failed to parse LLM response for Facebook DUMP from ${sourceUrlForPrompt}: ${
          parseError instanceof Error ? parseError.message : "Unknown error"
        }. Response text: ${responseText.substring(0, 500)}`
      );
      // Attempt to repair if it's a common JSON issue, though less likely if LLM is asked for JSON array
      try {
        const repairedJSON = repairJson(responseText);
        const repairedArray = JSON.parse(repairedJSON);
        if (!Array.isArray(repairedArray)) {
          throw new Error(
            "Repaired LLM response was not an array for Facebook dump."
          );
        }
        logger.info(
          `[ProcessingService] Successfully parsed REPAIRED JSON with ${repairedArray.length} listings from Facebook DUMP ${sourceUrlForPrompt}`
        );
        return repairedArray.map((item) => {
          const postUrl =
            item.postUrl ||
            `${sourceUrlForPrompt}#post-${
              item.sourceId || crypto.randomBytes(8).toString("hex")
            }`;
          const sourceId = item.sourceId || postUrl;
          const casavaId = item.casavaId || `${feedIdForPrompt}-${sourceId}`;

          const standardizedListing: StandardizedListing = {
            casavaId,
            sourceId,
            title: item.title || "Untitled Listing",
            description: item.description || "No description provided",
            address: {
              street: item.address?.street || "Not specified",
              city:
                item.address?.city || sourceCityNameContext || "Unknown City",
              state: item.address?.state || "N/A",
              postalCode: Number(item.address?.postalCode || 0),
              country: item.address?.country || "USA",
            },
            price: typeof item.price === "number" ? item.price : 0,
            availableFrom: new Date(item.availableFrom || new Date()),
            availableTo: new Date(
              item.availableTo ||
                new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
            ),
            rooms: typeof item.rooms === "number" ? item.rooms : 1,
            bathrooms: typeof item.bathrooms === "number" ? item.bathrooms : 1,
            amenities: Array.isArray(item.amenities) ? item.amenities : [],
            contactMethod: item.contactMethod || ContactMethod.OTHER,
            images: Array.isArray(item.images) ? item.images : [],
            parking: Boolean(item.parking),
            genderPreference: item.genderPreference || "N/A",
            postTime: item.postTime || new Date().toISOString(),
            postUrl,
            source: ListingSource.FACEBOOK,
            intent: item.intent || ListingIntent.OFFERING,
            userId: userIdForPrompt || "",
            feedId: feedIdForPrompt,
          };
          return standardizedListing;
        });
      } catch (repairError) {
        logger.error(
          `[ProcessingService] JSON repair also failed for Facebook DUMP ${sourceUrlForPrompt}: ${
            repairError instanceof Error
              ? repairError.message
              : "Unknown repair error"
          }`
        );
        throw new Error( // Re-throw original error or a combined one
          `Failed to parse or validate LLM response for Facebook DUMP ${sourceUrlForPrompt} (even after repair attempt): ${
            parseError instanceof Error
              ? parseError.message
              : "Unknown parse error"
          }`
        );
      }
    }
  } else {
    // Existing logic for single Craigslist listing (or other single items)
    const listingSourceId = rawItem.id || rawItem.sourceId || rawItem.post_url;
    const postUrl = rawItem.post_url; // Ensure postUrl is defined for single items
    if (!postUrl) {
      logger.error(
        `[ProcessingService] Missing post_url for single item processing. Item ID: ${listingSourceId}`
      );
      throw new Error(
        `Missing post_url for single item (ID: ${listingSourceId})`
      );
    }

    logger.info(
      `[ProcessingService] Starting LLM processing for SINGLE listing source ID: ${listingSourceId}, URL: ${postUrl}, CityContext: ${sourceCityNameContext}`
    );
    const todayForPrompt = new Date().toISOString();
    const prompt = generatePrompt(rawItem, {
      postTimeISO: rawItem.post_time_iso_scraped,
      postTimeText: rawItem.post_time_text_scraped,
      updatedTimeText: rawItem.updated_time_text_scraped,
      postUrl: postUrl,
      listingId: listingSourceId,
      availableDateHint: rawItem.available_date_hint_scraped,
      sourceCityName:
        rawItem.sourceCityNameForProcessing || sourceCityNameContext,
      currentISODateTime: todayForPrompt,
    });
    logger.debug(
      `[ProcessingService] Generated LLM prompt for single listing ${postUrl}`
    );

    const response = await ai.models.generateContent({
      model: LLM_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });
    const responseText =
      response.candidates?.[0]?.content?.parts?.[0]?.text || "";

    if (!responseText) {
      throw new Error(`No response from LLM API for ${postUrl}`);
    }
    logger.debug(
      `[ProcessingService] Received response from LLM API for ${postUrl}`
    );
    try {
      const parsedData = JSON.parse(responseText);
      const feedIdFromContext =
        rawItem.feedIdForProcessing || parsedData.feedId;
      const userIdFromContext =
        rawItem.userIdForProcessing || parsedData.userId;
      const finalSourceId = parsedData.sourceId || listingSourceId;
      const finalCasavaId =
        parsedData.casavaId || `${feedIdFromContext}-${finalSourceId}`;

      const standardizedListing: StandardizedListing = {
        casavaId: finalCasavaId,
        sourceId: finalSourceId,
        title: parsedData.title || "Untitled Listing",
        description: parsedData.description || "No description provided",
        address: {
          street: parsedData.address?.street || "Not specified",
          city:
            parsedData.address?.city || sourceCityNameContext || "Unknown City",
          state: parsedData.address?.state || "N/A",
          postalCode: Number(parsedData.address?.postalCode || 0),
          country: parsedData.address?.country || "USA",
        },
        price: typeof parsedData.price === "number" ? parsedData.price : 0,
        availableFrom: new Date(parsedData.availableFrom || new Date()),
        availableTo: new Date(
          parsedData.availableTo ||
            new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        ),
        rooms: typeof parsedData.rooms === "number" ? parsedData.rooms : 1,
        bathrooms:
          typeof parsedData.bathrooms === "number" ? parsedData.bathrooms : 1,
        amenities: Array.isArray(parsedData.amenities)
          ? parsedData.amenities
          : [],
        contactMethod: parsedData.contactMethod || ContactMethod.OTHER,
        images: Array.isArray(parsedData.images) ? parsedData.images : [],
        parking: Boolean(parsedData.parking),
        genderPreference: parsedData.genderPreference || "N/A",
        postTime: parsedData.postTime || new Date().toISOString(),
        postUrl,
        source:
          parsedData.source ||
          (postUrl.includes("craigslist.org")
            ? ListingSource.CRAIGSLIST
            : ListingSource.FACEBOOK),
        intent: parsedData.intent || ListingIntent.OFFERING,
        userId: userIdFromContext || "",
        feedId: feedIdFromContext,
      };
      logger.info(
        `[ProcessingService] Successfully parsed single listing data for ${postUrl}`
      );
      return standardizedListing;
    } catch (parseError: unknown) {
      logger.error(
        `[ProcessingService] Failed to parse LLM response for ${postUrl}: ${
          parseError instanceof Error ? parseError.message : "Unknown error"
        }. Response text: ${responseText.substring(0, 500)}`
      );
      throw new Error(
        `Failed to parse or validate LLM response for ${postUrl}: ${
          parseError instanceof Error ? parseError.message : "Unknown error"
        }`
      );
    }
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
          const processedListing = result.value;
          if (Array.isArray(processedListing)) {
            // Handle array of listings (Facebook dump case)
            processedListing.forEach((listing) => {
              standardizedListings.push({
                ...listing,
                userId: listing.userId || userId,
                feedId: listing.feedId || feedId,
              });
            });
          } else {
            // Handle single listing
            standardizedListings.push({
              ...processedListing,
              userId: processedListing.userId || userId,
              feedId: processedListing.feedId || feedId,
            });
          }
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
You are an advanced data extraction and standardization AI. Your primary mission is to transform raw, unstructured, or semi-structured housing listing information into a perfectly structured, factual, and generalized JSON object. The goal is to capture the essential facts of the listing while minimizing resemblance to the original User Generated Content (UGC) to respect copyright and ensure data consistency.

**Overall Directives:**
1. **Accuracy is Paramount:** Extract information as accurately as possible. If a piece of information is ambiguous or not present, use the specified defaults or "N/A" (for strings) / null (for optional numbers/booleans) / empty arrays. Do NOT invent information.
2. **Strict JSON Output:** Your entire response MUST be a single, valid JSON object. No markdown, no explanations, no text before or after the JSON.
3. **UGC Generalization (CRITICAL):**
   * **DO NOT copy verbatim sentences or long phrases from the original description or title.**
   * Instead, **SUMMARIZE** and **REPHRASE** the information into new, factual statements.
   * Focus on extracting objective facts (number of rooms, price, location features, key amenities, availability) rather than subjective claims or persuasive language.
4. **PII Removal:** Remove all Personally Identifiable Information (PII) such as specific names (unless it's clearly a 'posted by' field), phone numbers, and email addresses from the description and title, UNLESS it's explicitly meant for the contactInfo or userName field.
5. **Consistency:** Apply all formatting and extraction rules consistently.
6. **Image Processing (CRITICAL):**
   * **STRICTLY IGNORE ALL 50x50c IMAGES**
   * Only include full-size, valid image URLs
   * Filter out any images that are 50x50c or have similar dimensions
   * Default to empty array if no valid images found

**Input Data Context:**
* Current Date/Time: ${requiredFields.currentISODateTime}
* Source URL: ${requiredFields.postUrl}
* Source City Context: ${requiredFields.sourceCityName || "Not provided"}
* Listing ID: ${requiredFields.listingId}

**Raw Data Summary:**
${JSON.stringify(rawDataSummary, null, 2)}

**Extraction Instructions:**

1. **title (string, max 80 chars):**
   * Create a NEW, concise, factual title based on key attributes (room count, property type, general location, price).
   * Example: "2BR/1BA Apartment in Downtown Brooklyn, $1500"
   * If seeking, make it clear: "Seeking Studio in Astoria"
   * DO NOT copy or slightly modify the original title.

2. **description (string, max 750 chars):**
   * Write a NEW, neutral, factual summary of the housing offer/request.
   * Extract key details like size, features, roommate preferences, lifestyle.
   * DO NOT copy original description. REPHRASE completely. Write in a way that is easy to understand, descriptive, engaging, and concise.
   * Remove marketing fluff and PII.

3. **address (object):**
   * street (string): Extract specific street if clearly stated. Default: "Not specified"
   * city (string): 
     - PREFER "sourceCityContext" or "sourceCityNameFromScraper" if the scraped location hint within the post content is vague (e.g., "downtown", "near campus", "midtown") or seems misspelled/informal.
     - If the post's location hint is a specific, well-formed city name that aligns with or clarifies the "sourceCityContext"/"sourceCityNameFromScraper", use the post's version.
     - **FORMATTING (CRITICAL):** 
       * Always use proper spacing between words (e.g., "New York", NOT "Newyork")
       * ALWAYS capitalize EVERY word in the city name (e.g., "New York", "Los Angeles", "San Francisco", "Las Vegas")
       * Common city name corrections:
         - "Newyork" → "New York"
         - "Losangeles" → "Los Angeles"
         - "Sanfrancisco" → "San Francisco"
         - "Lasvegas" → "Las Vegas"
         - "Salt lake city" → "Salt Lake City"
         - "Kansas city" → "Kansas City"
       * When in doubt, use the proper noun capitalization from sourceCityContext/sourceCityNameFromScraper
     - Default: "sourceCityContext" (or "sourceCityNameFromScraper") or "Unknown City" if context is also missing.
   * state (string): Extract state abbreviation (e.g., "NY", "CA"). Infer from city if possible. Default: "N/A"
   * postalCode (string): Extract 5-digit postal code as a STRING. Default: "00000"
   * country (string): Default: "USA"

4. **price (number):**
   * Convert scrapedPriceString to a number
   * Remove "$", ",", "/month"
   * If "free" or not found, use 0
   * For ranges like "$1000-1200", use the lower value (1000)

5. **availableFrom (string, YYYY-MM-DD):**
   * Parse prioritizedScrapedAvailabilityHint or text
   * Handle "now", relative dates (e.g., "next Monday"), specific dates
   * If "now" or unstated, use today's date: "${today}"

6. **availableTo (string, YYYY-MM-DD):**
   * Parse hints or text (e.g., "end of August", "3-month lease")
   * If lease duration given (e.g. "6 months"), calculate from availableFrom
   * If open-ended or unstated, use: "${nextYearStr}"

7. **rooms (integer):**
   * Number of bedrooms
   * "Studio" = 1
   * If "2 beds" could mean 2 bedrooms, use 2
   * Default: 1

8. **bathrooms (float):**
   * Number of bathrooms (e.g., 1, 1.5, 2)
   * Default: 1

9. **amenities (array of strings):**
   * Array of factual amenities (e.g., "Furnished", "In-unit laundry", "Pet-friendly", "Gym", "Rooftop access")
   * Normalize terms (e.g., "W/D in unit" -> "In-unit laundry")
   * Default: []

10. **contactMethod (string enum):**
    * Best guess from: PHONE, EMAIL, TEXT, WHATSAPP, MESSENGER, OTHER
    * Default: "OTHER"

11. **images (array of strings):**
    * Array of valid image URLs from scrapedImages
    * Default: []

12. **parking (boolean):**
    * True if parking clearly available/included
    * False if explicitly not available or not mentioned
    * Default: false

13. **genderPreference (string):**
    * E.g., "Female only", "Male only", "Any", "No preference"
    * Default: "Any"

14. **postTime (string, YYYY-MM-DDTHH:mm:ssZ):**
    * Calculate from prioritizedScrapedPostTimeText or prioritizedScrapedUpdatedTimeText relative to currentISODateTimeForRelativeCalc
    * Prefer "updated" time if available
    * If ISO provided in prioritizedScrapedPostTimeISO, use that
    * Fallback: currentISODateTimeForRelativeCalc

15. **postUrl (string):**
    * Use provided postUrl: "${requiredFields.postUrl}"

16. **source (string enum):**
    * This MUST be "craigslist"

17. **intent (string enum):**
    * "OFFERING" if offering housing
    * "LOOKING" if seeking housing/roommates (check for "ISO", "seeking", "looking for")
    * Default: "OFFERING"

18. **Placeholder Fields (MUST be empty strings):**
    * casavaId: ""
    * userId: ""
    * feedId: ""

**REQUIRED JSON OUTPUT FORMAT:**
{
  "casavaId": "",
  "sourceId": "${requiredFields.listingId}",
  "title": "Concise Title",
  "description": "Neutral summary",
  "address": {
    "street": "123 Sublet Lane",
    "city": "Derived City",
    "state": "Derived State",
    "postalCode": "98102",
    "country": "USA"
  },
  "price": 1200,
  "availableFrom": "${today}",
  "availableTo": "${nextYearStr}",
  "rooms": 1,
  "bathrooms": 1,
  "amenities": ["Furnished", "Washer/Dryer"],
  "contactMethod": "EMAIL",
  "images": ["https://example.com/image.jpg"],
  "parking": true,
  "genderPreference": "Any",
  "postTime": "${requiredFields.currentISODateTime}",
  "postUrl": "${requiredFields.postUrl}",
  "intent": "OFFERING",
  "source": "craigslist",
  "userId": "",
  "feedId": ""
}`;
}

const parseLocalDate = (dateStr: string): Date => {
  // "2024-06-12" → new Date(2024, 5, 12) (months are 0-indexed)
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
};
