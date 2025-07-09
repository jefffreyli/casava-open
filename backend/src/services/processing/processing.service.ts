import {
  StandardizedListing,
  ContactMethod,
  Address,
  ListingIntent,
  ListingSource,
} from "../../types/listing.types.js";
import logger from "../../utils/logger.js";
import { GoogleGenAI, Type } from "@google/genai";
import crypto from "crypto";
import dotenv from "dotenv";
import {
  validateAndLimitTokens,
  createTokenAwareBatches,
} from "../../utils/token-limiter.js";
import { repairJson } from "./dataCleaning.js";
import {
  generateFacebookDumpPrompt,
  generatePrompt,
  generateNaturalLanguagePrompt,
} from "./prompts.js";
import { isSubletListing } from "./subletChecker.js";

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
    price: { type: Type.STRING },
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
    isSubleaseListing: { type: Type.BOOLEAN },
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
    "isSubleaseListing",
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
    "isSubleaseListing",
    "userId",
    "feedId",
  ],
};

// Function to map source type to ListingSource enum
function getSourceFromSourceType(sourceType: string): ListingSource | null {
  switch (sourceType) {
    case "craigslist":
      return ListingSource.CRAIGSLIST;
    case "facebook":
    case "facebook-apify":
      return ListingSource.FACEBOOK;
    case "airbnb":
      return ListingSource.AIRBNB;
    case "rednote-apify":
      return ListingSource.REDNOTE;
    case "furnishedfinder":
      return ListingSource.FURNISHEDFINDER;
    default:
      return null;
  }
}

export async function processListingService(
  rawItem: any,
  sourceCityNameContext?: string
): Promise<StandardizedListing | StandardizedListing[]> {
  // Handle Facebook dump case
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

    logger.warn(
      `[ProcessingService] Calling isSubletListing for Facebook DUMP from ${sourceUrlForPrompt}`
    );
    const isSublet = await isSubletListing(tokenLimited.content);
    if (!isSublet) {
      logger.info(
        `[ProcessingService] Filtered out non-sublet Facebook listing from ${sourceUrlForPrompt}`
      );
      return [];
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
        responseSchema: listingSchema,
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

      const facebookListings = parsedArray.map((item: any) => {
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
          price: typeof item.price === "string" ? item.price : "???",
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
          source: getSourceFromSourceType(rawItem.sourceType) || ListingSource.FACEBOOK,
          intent: item.intent || ListingIntent.OFFERING,
          isSubleaseListing:
            typeof item.isSubleaseListing === "boolean"
              ? item.isSubleaseListing
              : true,
          userId: userIdForPrompt || "",
          feedId: feedIdForPrompt,
        };
        return standardizedListing;
      });

      return facebookListings;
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
            price: typeof item.price === "string" ? item.price : "???",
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
            source: getSourceFromSourceType(rawItem.sourceType) || ListingSource.FACEBOOK,
            intent: item.intent || ListingIntent.OFFERING,
            isSubleaseListing:
              typeof item.isSubleaseListing === "boolean"
                ? item.isSubleaseListing
                : true,
            userId: userIdForPrompt || null,
            feedId: feedIdForPrompt,
          };
          return standardizedListing;
        });

        // Generate embeddings for all Facebook listings
        const facebookListings = repairedArray.map((item: any) => {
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
            price: typeof item.price === "string" ? item.price : "N/A",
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
            source: getSourceFromSourceType(rawItem.sourceType) || ListingSource.FACEBOOK,
            intent: item.intent || ListingIntent.OFFERING,
            isSubleaseListing:
              typeof item.isSubleaseListing === "boolean"
                ? item.isSubleaseListing
                : true,
            userId: userIdForPrompt || null,
            feedId: feedIdForPrompt,
          };
          return standardizedListing;
        });

        return facebookListings;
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
  }

  // Handle natural language input case
  if (rawItem.description && !rawItem.rawFacebookDump) {
    logger.info(
      `[ProcessingService] Starting LLM processing for natural language input`
    );

    const prompt = generateNaturalLanguagePrompt(rawItem.description, {
      sourceCityName:
        rawItem.sourceCityNameForProcessing ||
        sourceCityNameContext ||
        "Unknown",
      currentISODateTime: new Date().toISOString(),
    });

    const response = await ai.models.generateContent({
      model: LLM_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: listingSchema,
      },
    });

    const responseText =
      response.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!responseText) {
      throw new Error("No response from LLM API for natural language input");
    }

    try {
      const parsedListing = JSON.parse(responseText);
      return {
        ...parsedListing,
        casavaId: rawItem.casavaId,
        sourceId: rawItem.sourceId,
        postUrl: rawItem.post_url, // Use post_url (snake_case) from raw item
        postTime: rawItem.postTime,
        source: getSourceFromSourceType(rawItem.sourceType) || rawItem.source,
        intent: rawItem.intent,
        feedId: rawItem.feedId,
        userId: rawItem.userIdForProcessing,
        images: rawItem.images,
        price: (!parsedListing.price || parsedListing.price == "???") ? (rawItem.price || "???") : parsedListing.price
      };
    } catch (error) {
      logger.error("[ProcessingService] Failed to parse LLM response", {
        error,
        responseText,
      });
      throw new Error("Failed to parse listing details");
    }
  }

  // Handle single listing case (existing code)
  logger.info(
    `[ProcessingService] Starting LLM processing for single listing. URL: ${rawItem.post_url}`
  );
  const listingSourceId = rawItem.id || rawItem.sourceId || rawItem.post_url;
  const postUrl = rawItem.post_url;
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
    `[ProcessingService] Starting LLM processing for SINGLE listing source ID: ${listingSourceId}, URL: ${postUrl}, CityContext: ${sourceCityNameContext}, SourceType: ${rawItem.sourceType}`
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
    sourceType: rawItem.sourceType, // Pass source type to prompt generation
  });
  logger.debug(
    `[ProcessingService] Generated LLM prompt for single listing ${postUrl}`
  );

  const response = await ai.models.generateContent({
    model: LLM_MODEL,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: listingSchema,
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
    const feedIdFromContext = rawItem.feedIdForProcessing || parsedData.feedId;
    const userIdFromContext = rawItem.userIdForProcessing || parsedData.userId;
    const finalSourceId = parsedData.sourceId || listingSourceId;
    const finalCasavaId =
      parsedData.casavaId || `${feedIdFromContext}-${finalSourceId}`;

    logger.debug("[ProcessingService] Parsed timeframe data", {
      availableFrom: parsedData.availableFrom,
      availableTo: parsedData.availableTo,
      listingId: finalSourceId,
    });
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
      price: typeof parsedData.price === "string" ? parsedData.price : "???",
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
      images: Array.isArray(rawItem.images) ? rawItem.images : [],
      parking:
        parsedData.parking !== undefined ? Boolean(parsedData.parking) : null,
      genderPreference: parsedData.genderPreference || null,
      postTime: parsedData.postTime || new Date().toISOString(),
      postUrl,
      source: getSourceFromSourceType(rawItem.sourceType) || parsedData.source ||
        (postUrl.includes("craigslist.org")
          ? ListingSource.CRAIGSLIST
          : postUrl.includes("facebook.com")
          ? ListingSource.FACEBOOK
          : postUrl.includes("airbnb.com")
          ? ListingSource.AIRBNB
          : ListingSource.CRAIGSLIST), // Default to craigslist for unknown URLs
      intent: parsedData.intent || ListingIntent.OFFERING,
      isSubleaseListing:
        typeof parsedData.isSubleaseListing === "boolean"
          ? parsedData.isSubleaseListing
          : true,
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
      logger.debug("[ProcessingService] Processing Facebook dump for listing", {
        listingId: listing.sourceId,
        dumpSize: listing.rawFacebookDump
          ? Object.keys(listing.rawFacebookDump).length
          : 0,
      });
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
              // Add the listing to relevantListings array
              relevantListings.push(completeListingWithContext);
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
            // Add the single listing to standardizedListings array
            standardizedListings.push(completeListingWithContext);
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
