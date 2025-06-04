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
You are an expert data standardization system for Facebook Group sublet listings.
Your task is to meticulously analyze the provided raw text dump from a Facebook group, identify individual posts related to housing, and transform each into a structured JSON object.
The entire response MUST be a single JSON array, where each object in the array represents one housing post and conforms to the schema described below.
If no relevant housing posts are found, or if the input text seems corrupted or not like Facebook group content, return an empty JSON array [].
Do not include any markdown formatting, code blocks, or explanations outside the JSON array.

Current Date/Time for relative calculations: ${context.currentISODateTime}
Source Group URL: ${context.groupUrl}
Source City Context (if known): ${
    context.sourceCityName ||
    "Not explicitly provided, infer from content if possible"
  }
Maximum posts to extract if many are found: ${context.maxPostsToExtract}

Raw Text Dump from Facebook Group (This may contain multiple posts, HTML remnants, or be messy. Do your best to find actual posts):

For EACH housing-related post you identify (up to ${
    context.maxPostsToExtract
  } posts), extract the following information into a JSON object:
- sourceId (string): A unique identifier for the post. If a clear post ID is visible (e.g., from a URL snippet or a "Permalink"), use that. Otherwise, create a short hash of the core post text to serve as an ID.
- title (string): Create a concise, descriptive title (max 100 chars). Example: "Room for rent in Downtown", "Seeking 1BR Apt Aug-Dec". If post is seeking, make it clear.
- description (string): Summarize the post content (max 500 chars). Clean up any HTML tags if present. Remove PII (phone, email unless it's the explicit contact method).
- address (object: { street: string, city: string, state: string, postalCode: string (as string), country: string }):
    - city: Infer from post content or use "${
      context.sourceCityName || "Unknown City"
    }".
    - state: Infer from city or common state abbreviations.
    - street, postalCode: Extract if explicitly available, otherwise use "Not specified" and "00000".
    - country: Default "USA".
- price (number): Rent amount. Convert to number (e.g., "$1200/month" becomes 1200). If "free" or no price, use 0. If a range (e.g., 1000-1200), use the lower bound.
- availableFrom (string, format "YYYY-MM-DD"): Start date. Parse "available now", "June 2nd", "move-in date: YYYY-MM-DD". If "now", use "${today}". Default to "${today}".
- availableTo (string, format "YYYY-MM-DD"): End date. If "3 month sublet", calculate from availableFrom. Default to three months after availableFrom, or "${nextYearStr}" if not calculable.
- rooms (integer): Number of bedrooms. Default 1. If "studio", consider it 1 room.
- bathrooms (integer): Number of bathrooms. Default 1.
- amenities (array of strings): List of features (e.g., "Furnished", "In-unit laundry", "Pet-friendly"). Default [].
- contactMethod (string, enum: PHONE, EMAIL, TEXT, MESSENGER, OTHER): How to contact the poster. Default "MESSENGER" or "OTHER".
- images (array of strings): List of image URLs if provided or extractable from the post text. Default [].
- parking (boolean): True if parking is mentioned as available/included. Default false.
- genderPreference (string): E.g., "Female only", "Any", "No preference". Default "N/A".
- postTime (string, format "YYYY-MM-DDTHH:mm:ssZ"): Timestamp of the post. Calculate from relative times (e.g., "posted 2 hours ago", "Yesterday at 3:00 PM") based on "${
    context.currentISODateTime
  }". If only a date is given, use noon for that date. If not extractable, use "${
    context.currentISODateTime
  }".
- postUrl (string): Direct URL to the Facebook post. Often found near the post's timestamp or user profile link. If a specific post permalink is not clearly identifiable, use the main group URL ("${
    context.groupUrl
  }") suffixed with a fragment like "#post-" followed by the derived sourceId (e.g., "${
    context.groupUrl
  }#post-uniquePostId123").
- intent (string, enum: OFFERING, LOOKING): "OFFERING" if offering housing, "LOOKING" if seeking housing/roommates. Critically analyze post text for keywords like "seeking", "looking for", "ISO" (in search of) to determine if it's LOOKING. Otherwise, assume OFFERING.
- source (string): This MUST be "facebook".
- casavaId (string): LEAVE THIS FIELD AS AN EMPTY STRING: "". It will be populated later.
- userId (string): LEAVE THIS FIELD AS AN EMPTY STRING: "".
- feedId (string): LEAVE THIS FIELD AS AN EMPTY STRING: "".

Output ONLY the JSON array. Example of a single post object:
{
  "sourceId": "fb_post_12345",
  "title": "Sunny room in shared apartment",
  "description": "Looking for a clean and respectful roommate for a sunny room...",
  "address": { "street": "123 Main St", "city": "New York", "state": "NY", "postalCode": "10001", "country": "USA" },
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
  "casavaId": "",
  "userId": "",
  "feedId": ""
}

Remember: The output must be a valid JSON array [ {post1}, {post2}, ... ].
Focus on posts clearly related to housing sublets, rentals, or roommate searches. Ignore event announcements, items for sale (unless it's a housing listing with items), general discussions, etc.
If the input text is very short, garbled, or clearly not Facebook group content with multiple posts, return an empty array [].
`;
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
3.  description: Summarize "scrapedDetailPageFullText" into a paragraph of persuasive, descriptive writing (max 1000 chars). Remove PII (phone, email) and redundant phrases like "QR Code Link to This Post".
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
    * Defaults: street: "Not specified", city: (use derived city or "Unknown City"); make sure the city is properly spaced. For example it should be New York and not Newyork, state: (use derived state or "N/A"), postalCode: "00000", country: "USA".
8.  rooms: Number of bedrooms. Extract from text or "scrapedJsonLD.numberOfRooms". Default 1.
9.  bathrooms: Number of bathrooms. Extract from text. Default 1.
10. amenities: Array of strings. Extract from text and "scrapedJsonLD.amenityFeature".
11. contactMethod: Best guess (PHONE, EMAIL, TEXT, MESSENGER, OTHER). Default OTHER.
12. images: Use "scrapedImages". Ensure it's an array of valid URLs. Default [].
13. parking: Boolean. True if parking is clearly available/included. Default false.
14. genderPreference: E.g., "Female only", "Any". Default "N/A".
15. intent: "OFFERING" or "LOOKING". Default "OFFERING".
16. source: This MUST be "craigslist".

REQUIRED JSON OUTPUT FORMAT (Return ONLY this JSON object, no other text). If AvailableFrom and AvailableTo are not specified, use today's date for AvailableFrom and 1 year from today for AvailableTo.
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

const parseLocalDate = (dateStr: string): Date => {
  // "2024-06-12" → new Date(2024, 5, 12) (months are 0-indexed)
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
};
