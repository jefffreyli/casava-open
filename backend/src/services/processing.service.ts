import {
  StandardizedListing,
  ContactMethod,
  Address,
  ListingIntent,
  ListingSource,
} from "../types/listing.types.js";
import logger from "../utils/logger.js";
import { OpenAI } from "openai";
import { z } from "zod";
import crypto from "crypto";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const addressSchema = z.object({
  street: z.string().default("Not specified"),
  city: z.string().default("Seattle"),
  state: z.string().default("WA"),
  postalCode: z.number().default(98101),
  country: z.string().default("USA"),
});

const standardizedListingSchema = z
  .object({
    casavaId: z.string().default(() => crypto.randomUUID()),
    sourceId: z.string(),
    id: z.string(),
    title: z.string(),
    description: z.string(),
    address: addressSchema,
    price: z.number().default(0),
    availableFrom: z
      .string()
      .default(() => new Date().toISOString().split("T")[0]),
    availableTo: z.string().default(() => {
      const date = new Date();
      date.setFullYear(date.getFullYear() + 1);
      return date.toISOString().split("T")[0];
    }),
    rooms: z.number().default(1),
    bathrooms: z.number().default(1),
    amenities: z.array(z.string()).default([]),
    contactMethod: z.nativeEnum(ContactMethod).default(ContactMethod.OTHER),
    images: z.array(z.string()).default([]),
    parking: z.boolean().default(false),
    genderPreference: z.string().default("N/A"),
    postTime: z.string(),
    postUrl: z.string(),
    userId: z.string().optional(),
    intent: z.nativeEnum(ListingIntent).default(ListingIntent.OFFERING),
    feedId: z.string().default(""),
  })
  .transform((data) => ({
    ...data,
    availableFrom: new Date(data.availableFrom),
    availableTo: new Date(data.availableTo),
  }));

/**
 * Process a listing with OpenAI
 * @param raw - The raw listing data returned by the scraper endpoint (JSON)
 * @returns The standardized listing
 */
export async function processListingService(
  raw: any
): Promise<StandardizedListing> {
  logger.info("Starting OpenAI processing for single listing");
  try {
    // Extract required fields from raw data
    const postTime = raw.date || raw.postTime || new Date().toISOString();
    const postUrl = raw.url || raw.postUrl || raw.facebookUrl || "";
    const listingId = raw.id || raw.feedbackId || "";

    const prompt = generatePrompt(raw, {
      postTime,
      postUrl,
      listingId,
    });
    logger.debug("Generated OpenAI prompt");

    logger.info("Sending request to OpenAI API...");
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a data standardization expert. Your task is to extract and transform raw sublet listing data into a standardized format. Return ONLY a valid JSON object, no code, no explanations, no markdown formatting.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
    });

    const responseText = response.choices[0]?.message?.content;
    if (!responseText) {
      throw new Error("No response from OpenAI API");
    }

    logger.debug("Received response from OpenAI API");

    try {
      const transformedData = JSON.parse(responseText);

      // Ensure required fields from raw data are included
      const dataWithRequiredFields = {
        ...transformedData,
        id: listingId,
        postTime: postTime,
        postUrl: postUrl,
        sourceId: listingId,
        // Ensure address is included with defaults
        address: transformedData.address || {
          street: "Not specified street",
          city: "Not specified city",
          state: "Not specified state",
          postalCode: 10001,
          country: "USA",
        },
        feedId: transformedData.feedId || raw.feedId || "",
        intent: transformedData.intent || ListingIntent.OFFERING,
        userId: transformedData.userId || "",
      };

      // Validate the transformed data against our schema
      const validatedData = standardizedListingSchema.parse(
        dataWithRequiredFields
      );
      logger.info("Successfully parsed and validated listing data");
      // Ensure userId and feed_link are always strings and intent is set
      return {
        ...validatedData,
        feedId: validatedData.feedId || "",
        userId: validatedData.userId || "",
        intent: validatedData.intent || ListingIntent.OFFERING,
        availableFrom: validatedData.availableFrom || new Date(),
        availableTo:
          validatedData.availableTo ||
          new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
        contactMethod: validatedData.contactMethod || ContactMethod.OTHER,
        source: ListingSource.CRAIGSLIST,
      };
    } catch (parseError: unknown) {
      logger.error("Failed to parse OpenAI response:", {
        error: parseError,
        responseText,
      });
      const errorMessage =
        parseError instanceof Error ? parseError.message : "Unknown error";
      throw new Error(
        `Failed to parse OpenAI response as JSON: ${errorMessage}`
      );
    }
  } catch (error) {
    logger.error("Failed to process listing with OpenAI", error);
    throw error;
  }
}

/**
 * Process multiple listings in parallel with OpenAI
 * @param rawListings - Array of raw listing data
 * @param batchSize - Number of listings to process in parallel (default: 5)
 * @param userId - Optional userId parameter
 * @returns Array of standardized listings
 */
export async function processListingsBatchWithOpenAI(
  rawListings: any[],
  batchSize: number = 5,
  userId: string, 
  feedId: string 
): Promise<StandardizedListing[]> {
  logger.info(
    `Starting batch processing of ${rawListings.length} listings with batch size ${batchSize}`
  );
  const standardizedListings: StandardizedListing[] = [];
  const failedListings: { listing: any; error: string }[] = [];

  // Process listings in parallel batches
  for (let i = 0; i < rawListings.length; i += batchSize) {
    const batch = rawListings.slice(i, i + batchSize);
    logger.info(
      `Processing batch ${i / batchSize + 1} of ${Math.ceil(
        rawListings.length / batchSize
      )}`
    );

    try {
      // Process each listing in the batch in parallel
      const batchResults = await Promise.allSettled(
        batch.map((listing) => processListingService(listing))
      );

      // Handle results
      batchResults.forEach((result, index) => {
        if (result.status === "fulfilled") {
          // Add userId if provided
          const processedListing = {
            ...result.value,
            userId: userId || result.value.userId || "",
            feedId: result.value.feedId || "",
            intent: result.value.intent || ListingIntent.OFFERING,
            availableFrom: result.value.availableFrom || new Date(),
            availableTo:
              result.value.availableTo ||
              new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
            contactMethod: result.value.contactMethod || ContactMethod.OTHER,
          };
          standardizedListings.push(processedListing);
          logger.debug("Successfully processed and added listing to results");
        } else {
          const listing = batch[index];
          logger.error("Failed to process listing:", {
            error: result.reason,
            listingId: listing.id,
          });
          failedListings.push({
            listing,
            error:
              result.reason instanceof Error
                ? result.reason.message
                : "Unknown error",
          });
        }
      });
    } catch (error) {
      logger.error(
        `Error processing batch ${i / batchSize + 1} with OpenAI:`,
        error
      );
      // Add all listings in the failed batch to failedListings
      batch.forEach((listing) => {
        failedListings.push({
          listing,
          error:
            error instanceof Error ? error.message : "Batch processing error",
        });
      });
    }
  }

  // Log summary of processing results
  logger.info(
    `Completed batch processing. Successfully processed ${standardizedListings.length} out of ${rawListings.length} listings. Failed: ${failedListings.length}`
  );

  if (failedListings.length > 0) {
    logger.warn("Failed listings:", {
      count: failedListings.length,
      errors: failedListings.map((f) => ({
        id: f.listing.id,
        error: f.error,
      })),
    });
  }

  return standardizedListings;
}

/**
 * Generate a prompt for the OpenAI API to standardize a listing
 * @param raw - The raw listing data returned by the scraper endpoint (JSON)
 * @param requiredFields - Object containing required fields
 * @returns The prompt for the OpenAI API
 */
function generatePrompt(
  raw: any,
  requiredFields: { postTime: string; postUrl: string; listingId: string }
): string {
  const today = new Date().toISOString().split("T")[0];
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const nextYearStr = nextYear.toISOString().split("T")[0];

  return `
You are a data standardization expert. Your task is to extract and transform raw sublet listing data into a standardized format.

Raw data:
${JSON.stringify(raw, null, 2)}

Required fields that MUST be included in your response:
- id: "${requiredFields.listingId}"
- postTime: "${requiredFields.postTime}"
- postUrl: "${requiredFields.postUrl}"
- availableFrom: "${today}" (use today's date if not specified)
- availableTo: "${nextYearStr}" (use one year from today if not specified)
- address: {
    "street": "Not specified",
    "city": "Seattle",
    "state": "WA",
    "postalCode": 98101,
    "country": "USA"
  }

Instructions:
1. Extract and standardize the following information:
   - Title: Create a concise, descriptive title (max 100 chars)
   - Description: Rewrite in a neutral, factual tone (max 500 chars)
   - Price: Convert to a number, removing currency symbols and commas. Use 0 if not specified.
   - Dates: Convert to YYYY-MM-DD format. If dates are not specified:
     * availableFrom: Use today's date (${today})
     * availableTo: Use one year from today (${nextYearStr})
   - Rooms/Bathrooms: Extract as numbers, use 1 as default
   - Address: MUST be included with all fields. If not found in raw data, use:
     * street: "Not specified"
     * city: "Seattle"
     * state: "WA"
     * postalCode: 98101
     * country: "USA"
   - Amenities: Extract as an array of strings
   - Contact Method: Determine the primary contact method
   - Images: Extract all image URLs as an array

2. Data Cleaning Rules:
   - Remove personal information (phone numbers, emails, names)
   - Standardize abbreviations (e.g., "bdrm" → "bedroom")
   - Convert all prices to numbers
   - Normalize dates to YYYY-MM-DD format
   - Extract amenities from description if not explicitly listed
   - Ensure all URLs are absolute (add https:// if missing)

3. Validation Rules:
   - Price must be a number (use 0 if not specified)
   - Dates must be valid and in YYYY-MM-DD format
   - Room and bathroom counts must be numbers (use 1 as default)
   - Address MUST be included with all required fields
   - Contact method must be one of: PHONE, EMAIL, TEXT, WHATSAPP, MESSENGER, OTHER

IMPORTANT: Return ONLY a valid JSON object, no code, no explanations, no markdown formatting.
The response must be a single JSON object that can be parsed directly.

Example response format:
{
  "id": "${requiredFields.listingId}",
  "title": "2 Bedroom Apartment in Downtown Seattle",
  "description": "Modern apartment with updated amenities. Close to transit.",
  "address": {
    "street": "123 Main St",
    "city": "Seattle",
    "state": "WA",
    "postalCode": 98101,
    "country": "USA"
  },
  "price": 2000,
  "availableFrom": "${today}",
  "availableTo": "${nextYearStr}",
  "rooms": 2,
  "bathrooms": 1,
  "amenities": ["washer", "dryer", "parking", "utilities"],
  "contactMethod": "EMAIL",
  "images": ["https://www.example.com/image1.jpg"],
  "parking": false,
  "genderPreference": "N/A",
  "postTime": "${requiredFields.postTime}",
  "postUrl": "${requiredFields.postUrl}",
  "userId": "user_123",
}

Default values for missing fields:
- price: 0
- rooms: 1
- bathrooms: 1
- amenities: []
- contactMethod: "OTHER"
- images: []
- parking: false
- genderPreference: "N/A"
- availableFrom: "${today}"
- availableTo: "${nextYearStr}"
- userId: undefined
- address: {
    street: "Not specified street",
    city: "Not specified city",
    state: "Not specified state",
    postalCode: 99999,
    country: "Not specified country"
  }

DO NOT:
- Return JavaScript code
- Include markdown formatting
- Add explanations or comments
- Use single quotes for strings
- Include trailing commas
- Add any text before or after the JSON object
`;
}
