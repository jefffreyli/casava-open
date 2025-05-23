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
  street: z.string().optional().default("Not specified"),
  city: z.string().optional().default(""),
  state: z.string().optional().default(""),
  postalCode: z.preprocess((val) => {
    if (typeof val === "string") {
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? 0 : parsed; // Default to 0 if parsing fails
    }
    if (typeof val === "number") {
      return val;
    }
    return 0; // Default for other types or undefined
  }, z.number().optional().default(0)),
  country: z.string().optional().default("USA"),
});

// Zod schema for the standardized listing
const standardizedListingSchema = z
  .object({
    casavaId: z.string().default(() => crypto.randomUUID()),
    sourceId: z.string(),
    id: z.string(),
    title: z.string().default("Untitled Listing"),
    description: z.string().default("No description available."),
    address: addressSchema,
    price: z.number().default(0),
    availableFrom: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message:
          "Invalid availableFrom date string, should be YYYY-MM-DD or parsable by Date.parse()",
      })
      .default(() => new Date().toISOString().split("T")[0]),
    availableTo: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message:
          "Invalid availableTo date string, should be YYYY-MM-DD or parsable by Date.parse()",
      })
      .default(() => {
        const date = new Date();
        date.setFullYear(date.getFullYear() + 1);
        return date.toISOString().split("T")[0];
      }),
    rooms: z.number().default(1),
    bathrooms: z.number().default(1),
    amenities: z.array(z.string()).default([]),
    contactMethod: z.nativeEnum(ContactMethod).default(ContactMethod.OTHER),
    images: z.array(z.string().url()).default([]),
    parking: z.boolean().default(false),
    genderPreference: z.string().default("N/A"),
    postTime: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid postTime date string, should be ISO 8601 format",
      })
      .default(() => new Date().toISOString()),
    postUrl: z.string().url({ message: "Invalid postUrl" }),
    userId: z.string().optional(),
    intent: z.nativeEnum(ListingIntent).default(ListingIntent.OFFERING),
    feedId: z.string().default(""),
    source: z.nativeEnum(ListingSource).default(ListingSource.CRAIGSLIST),
  })
  .transform((data) => {
    let finalAvailableFrom = new Date(data.availableFrom);
    if (isNaN(finalAvailableFrom.getTime())) {
      logger.warn(
        `[ProcessingService SchemaTransform] Could not parse availableFrom: ${data.availableFrom} after Zod refine. Defaulting to today.`
      );
      finalAvailableFrom = new Date(new Date().toISOString().split("T")[0]);
    }

    let finalAvailableTo = new Date(data.availableTo);
    if (isNaN(finalAvailableTo.getTime())) {
      logger.warn(
        `[ProcessingService SchemaTransform] Could not parse availableTo: ${data.availableTo} after Zod refine. Defaulting to one year from today.`
      );
      const defaultEndDate = new Date();
      defaultEndDate.setFullYear(defaultEndDate.getFullYear() + 1);
      finalAvailableTo = new Date(defaultEndDate.toISOString().split("T")[0]);
    }
    return {
      ...data,
      availableFrom: finalAvailableFrom,
      availableTo: finalAvailableTo,
      postTime: new Date(data.postTime).toISOString(),
    };
  });

export async function processListingService(
  raw: any,
  sourceCityNameContext?: string
): Promise<StandardizedListing> {
  const listingSourceId = raw.id || raw.sourceId || raw.post_url;
  logger.info(
    `[ProcessingService] Starting OpenAI processing for listing source ID: ${listingSourceId}, URL: ${raw.post_url}, CityContext: ${sourceCityNameContext}`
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
      `[ProcessingService] Generated OpenAI prompt for ${raw.post_url}`
    );

    logger.info(
      `[ProcessingService] Sending request to OpenAI API for ${raw.post_url}...`
    );
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a data standardization expert for sublet listings. Your task is to extract and transform raw listing data into a structured JSON object. Return ONLY a valid JSON object, no code, no explanations, no markdown formatting. Prioritize any pre-extracted date/time information or hints if provided and valid. Ensure dates are in YYYY-MM-DD format and postTime is in ISO 8601 format. Use the provided 'sourceCityName' as the primary city if the listing's own location text is vague or missing. If 'postTimeText' (e.g., 'posted: x days ago') or 'updatedTimeText' is provided, calculate the absolute ISO 8601 'postTime' based on the 'currentISODateTime'. Prefer 'postTimeISO' if valid. Postal codes should be strings.",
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
      throw new Error(`No response from OpenAI API for ${raw.post_url}`);
    }
    logger.debug(
      `[ProcessingService] Received response from OpenAI API for ${raw.post_url}`
    );

    try {
      const transformedDataFromOpenAI = JSON.parse(responseText);

      const dataForValidation = {
        ...transformedDataFromOpenAI,
        id: listingSourceId,
        sourceId: listingSourceId,
        postUrl: raw.post_url,
        address: {
          street:
            transformedDataFromOpenAI.address?.street ||
            addressSchema.shape.street.parse(undefined),
          city:
            transformedDataFromOpenAI.address?.city ||
            raw.sourceCityNameForProcessing ||
            sourceCityNameContext ||
            addressSchema.shape.city.parse(undefined),
          state:
            transformedDataFromOpenAI.address?.state ||
            addressSchema.shape.state.parse(undefined),
          // Pass the postalCode as string if OpenAI returns it as string, preprocess will handle it
          postalCode: transformedDataFromOpenAI.address?.postalCode,
          country:
            transformedDataFromOpenAI.address?.country ||
            addressSchema.shape.country.parse(undefined),
        },
        images:
          transformedDataFromOpenAI.images &&
          Array.isArray(transformedDataFromOpenAI.images) &&
          transformedDataFromOpenAI.images.every(
            (img: any) => typeof img === "string" && img.startsWith("http")
          )
            ? transformedDataFromOpenAI.images
            : raw.images || [],
        feedId: raw.feedIdForProcessing || "",
        userId: raw.userIdForProcessing || undefined,
        source: ListingSource.CRAIGSLIST,
        intent: transformedDataFromOpenAI.intent || ListingIntent.OFFERING,
      };

      const validatedData = standardizedListingSchema.parse(dataForValidation);
      logger.info(
        `[ProcessingService] Successfully parsed and validated listing data for ${raw.post_url}`
      );
      return validatedData as StandardizedListing;
    } catch (parseError: unknown) {
      logger.error(
        `[ProcessingService] Failed to parse/validate OpenAI response for ${raw.post_url}:`,
        {
          error:
            parseError instanceof Error
              ? {
                  message: parseError.message,
                  stack: parseError.stack,
                  name: parseError.name,
                }
              : parseError,
          responseText,
          dataAttemptedValidation: JSON.stringify(
            JSON.parse(responseText),
            null,
            2
          ),
        }
      );
      const errorMessage =
        parseError instanceof Error
          ? parseError.message
          : "Unknown Zod/JSON parsing error";
      throw new Error(
        `Failed to parse or validate OpenAI response for ${raw.post_url}: ${errorMessage}`
      );
    }
  } catch (error) {
    logger.error(
      `[ProcessingService] Failed to process listing ${raw.post_url} with OpenAI`,
      error
    );
    throw error;
  }
}

export async function processListingsBatchWithOpenAI(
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
Return ONLY a valid JSON object. Do not include any explanations, comments, or markdown formatting.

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

JSON Output Format (Strictly Adhere - All fields must be present, use defaults. PostalCode MUST be a string.):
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
}
Ensure your entire response is a single, valid JSON object.
`;
}
