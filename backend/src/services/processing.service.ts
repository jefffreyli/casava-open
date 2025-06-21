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
import dotenv from "dotenv";
import {
  validateAndLimitTokens,
  createTokenAwareBatches,
} from "../utils/token-limiter.js";
import { isRelevantHousingListing } from "../utils/housing-filter.js";

// Load environment variables
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const LLM_MODEL = "gemini-2.0-flash-lite";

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
    bathrooms: { type: Type.NUMBER },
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
    "postTime",
    "postUrl",
    "source",
    "intent",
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

// Craigslist noise reduction function
function cleanCraigslistContent(content: string): string {
  if (!content) return content;

  // Common Craigslist noise patterns to remove
  const noisePatterns = [
    // QR code references
    /QR Code Link to This Post/gi,
    // Do NOT contact with spam, scam, or promotional offers
    /do NOT contact .*?spam.*?promotional/gi,
    /do NOT contact.*?solicitation/gi,
    // Posting ID references
    /post id:\s*\d+/gi,
    /posting id:\s*\d+/gi,
    // Copyright and legal text
    /© \d+ craigslist/gi,
    /avoid scams, deal locally/gi,
    /beware wiring.*?western union/gi,
    // Common spam phrases
    /click here to reply/gi,
    /reply to this post/gi,
    /flag this posting/gi,
    /best of craigslist/gi,
    // Repost warnings
    /this posting is being flagged/gi,
    /repost classifieds/gi,
    // Common boilerplate
    /\*\*\* NO PETS \*\*\*/gi,
    /\*\*\* NO SMOKING \*\*\*/gi,
    /background check required/gi,
    /first month.*last month.*deposit/gi,
    // Remove excessive punctuation
    /[!]{3,}/g,
    /[*]{3,}/g,
    /[-]{5,}/g,
    /[=]{3,}/g,
    // Remove excessive whitespace and line breaks
    /\n{3,}/g,
    /\s{3,}/g,
  ];

  let cleaned = content;

  // Apply noise reduction patterns
  noisePatterns.forEach((pattern) => {
    cleaned = cleaned.replace(pattern, " ");
  });

  // Final cleanup
  cleaned = cleaned
    .replace(/\s+/g, " ") // Normalize whitespace
    .replace(/^\s+|\s+$/g, "") // Trim
    .replace(/\n\s*\n/g, "\n"); // Remove empty lines

  return cleaned;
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
**CRITICAL RULES (MUST FOLLOW WITHOUT EXCEPTION):**
1. Your entire response MUST be a single, valid JSON array. No markdown, no explanations, no text before or after the JSON.
2. **Data Priority Hierarchy**: You MUST prioritize data sources in this order:
   - 1. Structured JSON-LD (if present)
   - 2. Specific HTML attributes
   - 3. The listing title
   - 4. The full text description
   - NEVER use the description to overwrite a value found in a higher-priority source.
3. **Data Cleaning**: NEVER include marketing language like 'best deal!' or 'must see!'. Summarize only objective facts.
4. **City Names**: ALWAYS capitalize every word in the city name (e.g., 'New York', 'Los Angeles', 'Salt Lake City'). Correct common misspellings like 'Newyork' to 'New York'.
5. **Image Processing**: **CRITICAL: IGNORE ALL 50x50c IMAGES.** Only include full-size, valid image URLs.
6. **Image Extraction**: 
   - **CRITICAL**: The 'images' field in your output JSON must contain image URLs.
   - If the input contains structured data with 'extractedImageUrls', USE THOSE URLS DIRECTLY.
   - Otherwise, extract image URLs from the post content text.
   - If no images are found, your output 'images' field MUST be an empty array []. DO NOT OMIT THIS FIELD.
   - IGNORE ALL 50x50c THUMBNAIL IMAGES. Only include full-size, valid image URLs.

You are an advanced data extraction and standardization AI. Your primary mission is to transform raw, unstructured, or semi-structured housing listing information from Facebook group posts into perfectly structured, factual, and generalized JSON objects. The goal is to capture the essential facts of each listing while minimizing resemblance to the original User Generated Content (UGC) to respect copyright and ensure data consistency.

**Overall Directives:**
1. **Accuracy is Paramount:** Extract information as accurately as possible. If a piece of information is ambiguous or not present, use the specified defaults or "N/A" (for strings) / null (for optional numbers/booleans) / empty arrays. Do NOT invent information.
2. **UGC Generalization (CRITICAL):**
   * **DO NOT copy verbatim sentences or long phrases from the original posts.**
   * Instead, **SUMMARIZE** and **REPHRASE** the information into new, factual statements.
   * Focus on extracting objective facts (number of rooms, price, location features, key amenities, availability) rather than subjective claims or persuasive language.
3. **PII Removal:** Remove all Personally Identifiable Information (PII) such as specific names (unless it's clearly a 'posted by' field), phone numbers, and email addresses from the descriptions and titles, UNLESS it's explicitly meant for the contactInfo or userName field.
4. **Consistency:** Apply all formatting and extraction rules consistently.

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
     - Apply the city name formatting rules from CRITICAL RULES section
     - Default: sourceCityName or "Unknown City"
   * state (string): Extract state abbreviation (e.g., "NY", "CA"). Infer from city if possible. Default: "N/A"
   * postalCode (string): Extract 5-digit postal code as a STRING. Default: "00000"
   * country (string): Default: "USA"

5. **price (number):**
   * Convert price text to a number
   * Remove "$", ",", "/month"
   * If "free" or not found, use 0
   * For ranges like "$1000-1200", use the lower value (1000)

6. **availableFrom (string, yyyy-MM-dd):**
   * Parse availability hints or text
   * Handle "now", relative dates (e.g., "next Monday"), specific dates
   * If "now" or unstated, use today's date: "${today}"

7. **availableTo (string, yyyy-MM-dd):**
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
    * Extract valid image URLs from the post content. This is a mandatory action.
    * Apply the image filtering rules from CRITICAL RULES section (ignore 50x50c).
    * Default: []

13. **parking (boolean):**
    * True if parking clearly available/included
    * False if explicitly not available or not mentioned
    * Default: false

14. **genderPreference (string):**
    * E.g., "Female only", "Male only", "Any", "No preference"
    * Default: "Any"

15. **postTime (string, yyyy-MM-ddTHH:mm:ssZ):**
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

    // Validate and limit token size for Facebook dump
    const tokenLimited = validateAndLimitTokens(
      rawItem.rawFacebookDump,
      `fb-dump-${feedIdForPrompt}`
    );

    if (tokenLimited.truncated) {
      logger.warn(
        `[ProcessingService] Facebook dump truncated from ${tokenLimited.originalLength} chars to fit token limit. Estimated tokens: ${tokenLimited.estimatedTokens}`
      );
    }

    const prompt = generateFacebookDumpPrompt(tokenLimited.content, {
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
            parking: item.parking !== undefined ? Boolean(item.parking) : null,
            genderPreference: item.genderPreference || null,
            postTime: item.postTime || new Date().toISOString(),
            postUrl,
            source: ListingSource.FACEBOOK,
            intent: item.intent || ListingIntent.OFFERING,
            userId: userIdForPrompt || null,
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

    // Validate and limit description size
    if (rawItem.description) {
      const descriptionLimited = validateAndLimitTokens(
        rawItem.description,
        `cl-${listingSourceId}`
      );
      if (descriptionLimited.truncated) {
        logger.warn(
          `[ProcessingService] Craigslist description truncated from ${descriptionLimited.originalLength} chars. Estimated tokens: ${descriptionLimited.estimatedTokens}`
        );
        rawItem.description = descriptionLimited.content;
      }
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
        parking:
          parsedData.parking !== undefined ? Boolean(parsedData.parking) : null,
        genderPreference: parsedData.genderPreference || null,
        postTime: parsedData.postTime || new Date().toISOString(),
        postUrl,
        source:
          parsedData.source ||
          (postUrl.includes("craigslist.org")
            ? ListingSource.CRAIGSLIST
            : ListingSource.FACEBOOK),
        intent: parsedData.intent || ListingIntent.OFFERING,
        userId: userIdFromContext || null,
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
    `[ProcessingService] Starting batch processing of ${rawListings.length} listings for feed ${feedId}, user ${userId}, city ${sourceCityName} with suggested batch size ${batchSize}`
  );
  const standardizedListings: StandardizedListing[] = [];
  const failedListings: { listingUrl: string; error: string }[] = [];

  // Create token-aware batches
  const getListingContent = (listing: any): string => {
    if (listing.rawFacebookDump) {
      return listing.rawFacebookDump;
    }
    return JSON.stringify(listing);
  };

  const tokenAwareBatches = createTokenAwareBatches(
    rawListings,
    getListingContent,
    batchSize
  );

  logger.info(
    `[ProcessingService] Created ${tokenAwareBatches.length} token-aware batches from ${rawListings.length} listings`
  );

  for (
    let batchIndex = 0;
    batchIndex < tokenAwareBatches.length;
    batchIndex++
  ) {
    const batch = tokenAwareBatches[batchIndex];
    logger.info(
      `[ProcessingService] Processing batch ${batchIndex + 1} of ${
        tokenAwareBatches.length
      } with ${batch.length} items for feed ${feedId}`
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

      batchResults.forEach(async (result, index) => {
        const originalListingUrl =
          batch[index]?.post_url || `unknown_url_in_batch_index_${index}`;
        if (result.status === "fulfilled") {
          const processedListing = result.value;
          if (Array.isArray(processedListing)) {
            // Handle array of listings (Facebook dump case)
            const relevantListings: StandardizedListing[] = [];
            const filteredListings: { title: string; reason: string }[] = [];

            processedListing.forEach(async (listing) => {
              const completeListingWithContext = {
                ...listing,
                userId: listing.userId || userId,
                feedId: listing.feedId || feedId,
              };

              // Apply relevance filter for Facebook listings
              if (!(await isRelevantHousingListing(completeListingWithContext))) {
                filteredListings.push({
                  title: completeListingWithContext.title,
                  reason: "Failed relevance check",
                });
              } else {
                relevantListings.push(completeListingWithContext);
              }
            });

            // Add relevant listings to the final list
            standardizedListings.push(...relevantListings);

            // Log filtering statistics
            if (filteredListings.length > 0) {
              logger.info(
                `[ProcessingService] Filtered out ${
                  filteredListings.length
                } irrelevant Facebook listings from batch ${batchIndex + 1}`
              );
              // Add to failedListings for logging purposes
              filteredListings.forEach((filtered) => {
                failedListings.push({
                  listingUrl: `filtered-${filtered.title.substring(0, 30)}...`,
                  error: filtered.reason,
                });
              });
            }
          } else {
            // Handle single listing (typically Craigslist)
            const completeListingWithContext = {
              ...processedListing,
              userId: processedListing.userId || userId,
              feedId: processedListing.feedId || feedId,
            };

            // Apply relevance filter to Craigslist listings too
            if (await isRelevantHousingListing(completeListingWithContext)) {
              standardizedListings.push(completeListingWithContext);
            } else {
              logger.info(
                `[ProcessingService] Filtered out irrelevant Craigslist listing: ${completeListingWithContext.title}`
              );
              failedListings.push({
                listingUrl: completeListingWithContext.postUrl,
                error: "Failed relevance check",
              });
            }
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
          batchIndex + 1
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

  // Count filtered listings (those with "Failed relevance check" error)
  const filteredListings = failedListings.filter(
    (item) => item.error === "Failed relevance check"
  );
  const errorListings = failedListings.filter(
    (item) => item.error !== "Failed relevance check"
  );

  logger.info(
    `[ProcessingService] Completed batch processing for feed ${feedId}. Successfully processed ${standardizedListings.length} of ${rawListings.length} listings. Failed: ${errorListings.length}. Filtered: ${filteredListings.length}`
  );

  if (errorListings.length > 0) {
    logger.warn(
      `[ProcessingService] Summary of failed listings for feed ${feedId}:`,
      {
        count: errorListings.length,
        failures: errorListings,
      }
    );
  }

  if (filteredListings.length > 0) {
    logger.info(
      `[ProcessingService] Summary of filtered listings for feed ${feedId}:`,
      {
        count: filteredListings.length,
        filtered: filteredListings.slice(0, 10), // Log only first 10 to avoid excessive logging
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

  // Clean Craigslist content to reduce noise for LLM processing
  const cleanedDescription = cleanCraigslistContent(raw.description || "");
  const cleanedTitle = cleanCraigslistContent(raw.title || "");

  const rawDataSummary = {
    scrapedImageUrls: raw.images || [],
    scrapedListingTitle: cleanedTitle,
    scrapedPriceString: raw.price,
    scrapedLocationHint: raw.location,
    scrapedDetailPageFullText: cleanedDescription,
    prioritizedScrapedPostTimeISO: requiredFields.postTimeISO,
    scrapedAvailabilityHint: requiredFields.availableDateHint,
    scrapedJsonLD: raw.jsonDataFromDetail,
    scrapedStructuredAttributes: raw.attributes || [],
    sourceCityNameFromScraper: requiredFields.sourceCityName,
    currentISODateTimeForRelativeCalc: requiredFields.currentISODateTime,
    // Facebook-specific fields for structured data processing
    facebookPostId: raw.facebookPostId,
    extractedImageUrls: raw.extractedImageUrls || raw.images || [], // For Facebook structured data
    extractedPrice: raw.jsonDataFromDetail?.extracted_price,
    extractedLocation: raw.jsonDataFromDetail?.extracted_location,
    isFacebookStructuredData: Boolean(
      raw.facebookPostId || raw.extractedImageUrls
    ),
  };

  return `
**CRITICAL RULES (MUST FOLLOW WITHOUT EXCEPTION):**
1. Your entire response MUST be a single, valid JSON object. No markdown, no explanations, no text before or after the JSON.
2. **Data Priority Hierarchy**: You MUST prioritize data sources in this order:
   - 1. Structured JSON-LD (scrapedJsonLD)
   - 2. Structured attributes array (scrapedStructuredAttributes)
   - 3. Specific HTML attributes
   - 4. The listing title
   - 5. The full text description
   - NEVER use the description to overwrite a value found in a higher-priority source.
3. **Amenities Processing**: You MUST prioritize amenities sources in this order:
   - 1. Structured attributes array (scrapedStructuredAttributes) - use these FIRST
   - 2. JSON-LD structured data
   - 3. Description text (only for supplemental amenities not found above)
4. **Data Cleaning**: NEVER include marketing language like 'best deal!' or 'must see!'. Summarize only objective facts.
5. **City Names**: ALWAYS capitalize every word in the city name (e.g., 'New York', 'Los Angeles', 'Salt Lake City'). Correct common misspellings like 'Newyork' to 'New York'.
6. **Image Processing**: **CRITICAL: IGNORE ALL 50x50c IMAGES.** Only include full-size, valid image URLs.
7. **Image Extraction**: 
   - **CRITICAL**: Check if 'isFacebookStructuredData' is true in the input data
   - If Facebook structured data: Use 'extractedImageUrls' array for the 'images' field
   - If Craigslist data: Use 'scrapedImageUrls' array for the 'images' field
   - If both arrays are empty, your output 'images' field MUST be an empty array []
   - DO NOT OMIT THIS STEP. The 'images' field is required in your output.

You are a hyper-vigilant, detail-oriented data extraction engine. Your sole purpose is to transform raw housing listing data into a perfectly structured, factual JSON object. You must follow all instructions precisely and without deviation.

**Additional Processing Rules:**
1. NEVER hallucinate or infer data. If information is not explicitly present, use the specified defaults.
2. NEVER modify or round numeric values unless explicitly instructed.
3. NEVER include promotional or subjective language in titles or descriptions.
4. ALWAYS follow the Data Priority Hierarchy from CRITICAL RULES section
5. **Structured Attributes Processing**: The 'scrapedStructuredAttributes' array contains pre-extracted, reliable amenity and feature data. Use these as your PRIMARY source for the amenities field.

**Input Data Summary:**
${JSON.stringify(rawDataSummary, null, 2)}

**Extraction Instructions:**

1. **title (string, max 80 chars):**
   - Create a NEW, factual title using ONLY verified attributes
   - Format: "[rooms]BR/[bathrooms]BA [type] in [neighborhood], $[price]"
   - Example: "1BR/2BA Sublet in Capitol Hill, $1430"

2. **description (string, max 750 chars):**
   - Write a NEW, neutral summary focusing on objective facts
   - MUST mention if it's a room sublet within a larger suite
   - Exclude promotional language and subjective claims

3. **address (object):**
   - city: Use scrapedJsonLD.address.addressLocality or sourceCityNameFromScraper
   - Apply the city name formatting rules from CRITICAL RULES section
   - Other fields: Use scrapedJsonLD.address or defaults

4. **price (number):**
   - Priority 1: scrapedJsonLD.offers.price (numeric value only)
   - Priority 2: Parse scrapedPriceString (extract only numeric value)
   - Fallback: 0
   - NEVER round or modify the numeric value

5. **availableFrom (string, yyyy-MM-dd):**
   - Parse EXACTLY from scrapedAvailabilityHint
   - If hint is "available jun 23", use June 23rd of current year
   - If no hint, use today's date: "${today}"
   - NEVER infer or modify the date

6. **availableTo (string, yyyy-MM-dd):**
   - Parse EXACTLY from availability hints
   - If hint mentions specific end date, use that date
   - If hint mentions month only (e.g., "end of August"), use last day of that month
   - If open-ended, use: "${nextYearStr}"
   - NEVER infer or modify the date

7. **rooms (integer):**
   - Priority 1: scrapedJsonLD.numberOfBedrooms
   - Priority 2: Parse 'xBR' from scrapedStructuredAttributes
   - Priority 3: Parse 'xBR' from HTML attributes
   - Priority 4: Default to 1
   - If listing mentions "room in X-bedroom suite", rooms = 1
   - NEVER use the total suite bedrooms as the room count

8. **bathrooms (float):**
   - Priority 1: scrapedJsonLD.numberOfBathroomsTotal
   - Priority 2: Parse from scrapedStructuredAttributes (e.g., '2Ba' -> 2)
   - Priority 3: Parse from HTML attributes
   - Fallback: 1
   - NEVER round or modify the value

9. **amenities (array of strings):**
   **CRITICAL PROCESSING ORDER:**
   - **Step 1**: Start with scrapedStructuredAttributes - normalize and clean these (e.g., "laundry in building" -> "Laundry on site", "w/d hookups" -> "Washer/dryer hookups")
   - **Step 2**: Add any additional amenities from scrapedJsonLD if not already covered
   - **Step 3**: ONLY supplement with description-derived amenities if not found in Steps 1-2
   - **Examples of normalization**: "cats OK" -> "Pet-friendly (cats)", "parking" -> "Parking available", "furnished" -> "Furnished"
   - **Never duplicate**: If "laundry" is in structured attributes, don't add "laundry" from description

10. **images (array of strings):**
   - Directly copy the array of URLs from the 'scrapedImageUrls' field in the 'Input Data Summary' provided above. This is a mandatory action.

11. **postTime (string, yyyy-MM-ddTHH:mm:ssZ):**
   - Use prioritizedScrapedPostTimeISO if available
   - Otherwise, calculate from text hints relative to ${
     requiredFields.currentISODateTime
   }
   - NEVER infer or modify the timestamp

**REQUIRED JSON OUTPUT FORMAT:**
{
  "casavaId": "",
  "sourceId": "${requiredFields.listingId}",
  "title": "1BR Sublet in 4-Bedroom Suite",
  "description": "A private room is available for sublet in a 4-bedroom apartment suite. Located in Capitol Hill, the apartment features views of downtown. The location is near public transit and restaurants. Student preference mentioned.",
  "address": {
    "street": "1107 E Madison St",
    "city": "Seattle",
    "state": "WA",
    "postalCode": "98122",
    "country": "USA"
  },
  "price": 1430,
  "availableFrom": "${new Date().getFullYear()}-06-23",
  "availableTo": "${new Date().getFullYear()}-08-31",
  "rooms": 1,
  "bathrooms": 2,
  "amenities": ["Furnished", "Laundry on site", "Wheelchair accessible", "EV charging"],
  "contactMethod": "OTHER",
  "images": ["https://images.craigslist.org/00101_7OiKb0rfbC0_0t20CI_600x450.jpg"],
  "parking": true,
  "genderPreference": "Any",
  "postTime": "2025-05-13T18:17:13-0700",
  "postUrl": "${requiredFields.postUrl}",
  "intent": "OFFERING",
  "source": "craigslist",
  "userId": "",
  "feedId": ""
}
`;
}

const parseLocalDate = (dateStr: string): Date => {
  // "2024-06-12" → new Date(2024, 5, 12) (months are 0-indexed)
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
};
