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
import { processRawItemWithLLM } from "./processing/llm-processor.js";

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

/**
 * Process a single listing item or Facebook dump using the LLM processor module.
 */
export async function processListingService(
  rawItem: any, // Can be a single listing item or a raw Facebook dump container
  sourceCityNameContext?: string
): Promise<StandardizedListing | StandardizedListing[]> {
  return processRawItemWithLLM(rawItem, sourceCityNameContext);
}

/**
 * Process multiple listings in batches using the new modular processing approach.
 */
export async function batchProcessListings(
  rawListings: any[],
  batchSize: number = 5,
  userId: string,
  feedId: string,
  sourceCityName: string
): Promise<StandardizedListing[]> {
  logger.info(
    `[ProcessingService] Starting batch processing of ${rawListings.length} listings for feed ${feedId} with batch size ${batchSize}`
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
