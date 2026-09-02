// backend/src/services/processing/queue.service.ts
import { batchProcessListings } from "./processing.service.js";
import { StandardizedListingInput } from "../../sources/IScraper.js";
import { prisma } from "../../utils/prisma.js";
// Using string constants instead of Prisma enums since they were removed
import {
  StandardizedListing,
  ContactMethod,
  ListingSource,
  ListingIntent,
} from "../../types/listing.types.js";
import { embeddingService } from "../embedding.service.js";
import logger from "../../utils/logger.js";
import { sanitizeString, sanitizeStringArray } from "./dataCleaning.js";
import pLimit from "p-limit";
import crypto from "crypto";
import { trustAssessmentService } from "../trust-assessment.service.js";

// --- CONFIGURATION FOR UPGRADED (PAID) GEMINI PLAN ---
const UPGRADED_CONCURRENT_REQUESTS = 20;
const UPGRADED_BATCH_SIZE = 10;
const UPGRADED_DELAY_MS = 200;
const TRUST_ASSESSMENT_BATCH_TIMEOUT_MS = 5_000;
const TRUST_ASSESSMENT_MAX_OUTSTANDING = 100;
const trustAssessmentLimit = pLimit(3);

// --- STATE MANAGEMENT ---
const listingQueue: StandardizedListingInput[] = [];
let isProcessing = false;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function settleWithTimeout<T>(
  operation: Promise<T>,
  timeoutMs: number
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const processQueue = async () => {
  if (isProcessing) return;
  isProcessing = true;
  logger.info(
    `[QueueProcessor] Starting HIGH-THROUGHPUT processing. Queue size: ${listingQueue.length}`
  );

  const limit = pLimit(UPGRADED_CONCURRENT_REQUESTS);

  while (listingQueue.length > 0) {
    const itemsToProcess = listingQueue.splice(0, UPGRADED_BATCH_SIZE);
    const feedId = itemsToProcess[0]?.feedIdForProcessing;

    if (!feedId) {
      logger.error(
        "[QueueProcessor] Halting batch: Item in queue is missing a feedId."
      );
      continue;
    }

    logger.info(
      `[QueueProcessor] Processing batch of ${itemsToProcess.length} for feed ${feedId}. Remaining: ${listingQueue.length}`
    );

    try {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: "PROCESSING_LISTINGS",
          initialScrapeMessage: `AI processing batch of ${itemsToProcess.length} listings...`,
        },
      });

      // Your existing batchProcessListings function is now called with high concurrency
      const processedListings = await limit(() =>
        batchProcessListings(
          itemsToProcess,
          itemsToProcess.length,
          "system-queue-fast",
          feedId,
          itemsToProcess[0].sourceCityNameForProcessing
        )
      );

      // Save processed listings to database
      if (processedListings.length > 0) {
        await saveListingsToDatabase(processedListings, feedId);
      }
    } catch (error) {
      logger.error(
        `[QueueProcessor] Error processing batch for feed ${feedId}:`,
        error
      );
    }

    await delay(UPGRADED_DELAY_MS);
  }

  isProcessing = false;
  logger.info(
    "[QueueProcessor] Queue empty. HIGH-THROUGHPUT processor is now idle."
  );
};

async function saveListingsToDatabase(
  processedListings: StandardizedListing[],
  feedId: string
): Promise<void> {
  try {
    // Filter out non-sublease listings before saving to database
    // Exception: Accept all listings from Furnished Finder since they are legitimate furnished rentals
    const subleaseListings = processedListings.filter(
      (listing) =>
        listing.isSubleaseListing === true ||
        listing.source === "furnishedfinder"
    );

    if (subleaseListings.length !== processedListings.length) {
      logger.info(
        `[QueueProcessor] Filtered out ${
          processedListings.length - subleaseListings.length
        } non-relevant posts for feed ${feedId}. Saving ${
          subleaseListings.length
        } relevant listings (subleases + furnished rentals).`
      );
    }

    if (subleaseListings.length === 0) {
      logger.info(
        `[QueueProcessor] No valid listings found for feed ${feedId} after filtering`
      );
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: "COMPLETED",
          initialScrapeProgress: 100,
          initialScrapeMessage:
            "No valid sublease listings found after filtering.",
          initialScrapeEndedAt: new Date(),
          scrapeStatus: "IDLE",
          lastScrapedAt: new Date(),
        },
      });
      return;
    }

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: "SAVING_LISTINGS",
        initialScrapeProgress: 90,
        initialScrapeMessage: `Saving ${subleaseListings.length} sublease listings...`,
      },
    });

    // Save ONLY sublease listings to database
    subleaseListings.forEach((listing, index) => {
      if (!listing.postUrl) {
        logger.error(`[QueueProcessor] Listing ${index} has undefined postUrl!`, {
          casavaId: listing.casavaId,
          sourceId: listing.sourceId,
          title: listing.title?.substring(0, 50),
        });
      }
    });
    
    const listingsToSave = subleaseListings
      .filter((listing) => Array.isArray(listing.images) && listing.images.length > 0)
      .map((listing) => ({
        casavaId:
          sanitizeString(listing.casavaId) ||
          `processed-${feedId}-${crypto.randomBytes(8).toString("hex")}`,
        sourceId:
          sanitizeString(listing.sourceId) ||
          sanitizeString(
            listing.postUrl?.split("/").pop()?.replace(".html", "")
          ) ||
          crypto.randomBytes(8).toString("hex"),
        title: sanitizeString(listing.title) || "Untitled Listing",
        description:
          sanitizeString(listing.description) || "No description provided.",
        price: (() => {
          if (typeof listing.price === "string") {
            const numeric = parseFloat(listing.price.replace(/[^0-9.]/g, ""));
            return isNaN(numeric) ? "???" : `$${numeric}`;
          }
          if (typeof listing.price === "number") {
            return listing.price > 0 ? `$${listing.price}` : "???";
          }
          return "???";
        })(),
        availableFrom: (() => {
          const fromDate = new Date(listing.availableFrom);
          return !isNaN(fromDate.getTime()) ? fromDate : new Date();
        })(),
        availableTo: (() => {
          const toDate = new Date(listing.availableTo);
          return !isNaN(toDate.getTime())
            ? toDate
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        })(),
        rooms: typeof listing.rooms === "number" ? listing.rooms : 1,
        bathrooms: typeof listing.bathrooms === "number" ? listing.bathrooms : 1,
        amenities: sanitizeStringArray(listing.amenities),
        contactMethod: listing.contactMethod || "OTHER",
        addressStreet: sanitizeString(listing.address?.street) || "Not specified",
        addressCity: sanitizeString(listing.address?.city) || "Unknown City",
        addressState: sanitizeString(listing.address?.state) || "N/A",
        addressPostalCode:
          typeof listing.address?.postalCode === "number"
            ? listing.address.postalCode
            : 0,
        addressCountry: sanitizeString(listing.address?.country) || "USA",
        images: deduplicateImages(listing.images),
        parking: listing.parking !== undefined ? Boolean(listing.parking) : null,
        genderPreference: sanitizeString(listing.genderPreference) || null,
        postTime: (() => {
          const postDate = new Date(listing.postTime);
          if (isNaN(postDate.getTime())) {
            logger.warn(`[QueueProcessor] Invalid postTime value for listing ${listing.sourceId}:`, {
              postTime: listing.postTime,
              postTime_type: typeof listing.postTime,
              title: listing.title?.substring(0, 50),
            });
            return new Date().toISOString();
          }
          return postDate.toISOString();
        })(),
        postUrl: sanitizeString(listing.postUrl),
        source:
          (listing.source as ListingSource) ||
          ListingSource.CRAIGSLIST,
        intent: listing.intent || "OFFERING",
        isSubleaseListing:
          typeof listing.isSubleaseListing === "boolean"
            ? listing.isSubleaseListing
            : true,
        feedId: feedId,
        userId: listing.userId, // Associate listing with the user who created the feed
      }));

    // Create the listings in a transaction
    const createdListings = await prisma.$transaction(
      listingsToSave.map((listing) =>
        prisma.listing.upsert({
          where: {
            postUrl: listing.postUrl,
          },
          update: {
            title: sanitizeString(listing.title) || "Untitled Listing",
            description:
              sanitizeString(listing.description) || "No description provided.",
            price: sanitizeString(String(listing.price)) || "???",
            availableFrom: listing.availableFrom,
            availableTo: listing.availableTo,
            rooms: listing.rooms,
            bathrooms: listing.bathrooms,
            amenities: sanitizeStringArray(listing.amenities),
            contactMethod: listing.contactMethod,
            addressStreet:
              sanitizeString(listing.addressStreet) || "Not specified",
            addressCity: sanitizeString(listing.addressCity) || "Unknown City",
            addressState: sanitizeString(listing.addressState) || "N/A",
            addressPostalCode: listing.addressPostalCode,
            addressCountry: sanitizeString(listing.addressCountry) || "USA",
            images: deduplicateImages(listing.images),
            parking: listing.parking,
            genderPreference: sanitizeString(listing.genderPreference) || null,
            postTime: listing.postTime,
            postUrl: sanitizeString(listing.postUrl),
            source: listing.source,
            intent: listing.intent,
            userId: listing.userId, // Associate listing with the user who created the feed
          },
          create: {
            ...listing,
            id: crypto.randomUUID(),
            price: sanitizeString(String(listing.price)) || "???",
            updatedAt: new Date(),
          },
        })
      )
    );

    logger.info(
      `[QueueProcessor] Successfully saved ${createdListings.length} listings for feed ${feedId}`
    );

    // Assessment failures are deliberately non-blocking: ingestion and existing
    // listing retrieval must continue when the optional trust table/provider is
    // unavailable. The batch and concurrency are both bounded.
    const assessmentCapacity = Math.max(
      0,
      TRUST_ASSESSMENT_MAX_OUTSTANDING -
        trustAssessmentLimit.activeCount -
        trustAssessmentLimit.pendingCount
    );
    const assessmentListings = createdListings.slice(0, assessmentCapacity);
    const deferredAssessmentCount = createdListings.length - assessmentListings.length;
    if (deferredAssessmentCount > 0) {
      logger.warn("[QueueProcessor] Trust assessment queue is at capacity", {
        deferredCount: deferredAssessmentCount,
        maxOutstanding: TRUST_ASSESSMENT_MAX_OUTSTANDING,
      });
    }
    const assessmentResults = await settleWithTimeout(
      Promise.allSettled(
        assessmentListings.map((listing) =>
          trustAssessmentLimit(() =>
            trustAssessmentService.evaluateAndPersist(listing)
          )
        )
      ),
      TRUST_ASSESSMENT_BATCH_TIMEOUT_MS
    );
    if (!assessmentResults) {
      logger.warn("[QueueProcessor] Trust assessment batch timed out", {
        timeoutMs: TRUST_ASSESSMENT_BATCH_TIMEOUT_MS,
        scheduledCount: assessmentListings.length,
      });
    }
    const failedAssessmentCount =
      assessmentResults?.filter((result) => result.status === "rejected").length ?? 0;
    if (failedAssessmentCount > 0) {
      logger.warn("[QueueProcessor] Some trust assessments were unavailable", {
        failedCount: failedAssessmentCount,
        scheduledCount: assessmentListings.length,
      });
    }

    // Generate embeddings ONLY for listings that were successfully saved to database
    if (createdListings.length > 0) {
      try {
        // Convert saved Prisma listings back to StandardizedListing format for embeddings
        const listingsForEmbedding: StandardizedListing[] = createdListings.map(
          (saved) => ({
            casavaId: saved.casavaId,
            sourceId: saved.sourceId,
            title: saved.title,
            description: saved.description,
            address: {
              street: saved.addressStreet,
              city: saved.addressCity,
              state: saved.addressState,
              postalCode: saved.addressPostalCode,
              country: saved.addressCountry,
            },
            price: saved.price || "???",
            availableFrom: saved.availableFrom,
            availableTo: saved.availableTo,
            rooms: saved.rooms,
            bathrooms: saved.bathrooms,
            amenities: saved.amenities,
            contactMethod: saved.contactMethod as ContactMethod,
            images: saved.images,
            parking: saved.parking,
            genderPreference: saved.genderPreference,
            postTime: saved.postTime,
            postUrl: saved.postUrl,
            source: saved.source as ListingSource,
            intent: saved.intent as ListingIntent,
            isSubleaseListing: saved.isSubleaseListing,
            feedId: saved.feedId,
            userId: saved.userId,
          })
        );

        await embeddingService.batchProcessEmbeddings(listingsForEmbedding);
        logger.info(
          `[QueueProcessor] Generated embeddings for ${createdListings.length} saved sublease listings`
        );
      } catch (embeddingError) {
        logger.error(
          `[QueueProcessor] Failed to generate embeddings for saved listings from feed ${feedId}:`,
          embeddingError
        );
        // Don't throw error - embedding failure shouldn't stop the overall process
      }
    }

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: "COMPLETED",
        initialScrapeProgress: 100,
        initialScrapeMessage: `Successfully saved ${createdListings.length} sublease listings and generated embeddings.`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: "IDLE",
        lastScrapedAt: new Date(),
      },
    });
  } catch (error) {
    logger.error(
      `[QueueProcessor] Error saving listings for feed ${feedId}:`,
      error
    );
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: "FAILED",
        initialScrapeMessage: `Error saving listings: ${(
          error as Error
        ).message.substring(0, 250)}`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: "IDLE",
      },
    });
  }
}

// Function to deduplicate images and keep only highest resolution versions
function deduplicateImages(images: string[]): string[] {
  if (!images || images.length === 0) return [];

  const imageQualityMap = new Map<string, { url: string; qualityScore: number }>();

  // Function to get quality score based on resolution
  const getResolutionScore = (url: string): number => {
    if (url.includes("1200x900")) return 10;
    if (url.includes("600x450")) return 8;
    if (url.includes("300x300")) return 6;
    if (url.includes("50x50c")) return 1; // Thumbnails get lowest score
    return 5; // Default for unknown resolutions
  };

  // Function to extract base image ID from Craigslist URLs
  const getBaseImageId = (url: string): string => {
    // Extract the base image ID from URLs like:
    // https://images.craigslist.org/00a0a_6OPdDRKu0qf_0hd0cU_600x450.jpg
    // https://images.craigslist.org/00a0a_6OPdDRKu0qf_0hd0cU_50x50c.jpg
    const match = url.match(/([a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)+)(?:_\d+x\d+c?)?\.(?:jpg|jpeg|png|gif)/i);
    return match ? match[1] : url;
  };

  // Process each image
  images.forEach((imageUrl) => {
    if (!imageUrl || typeof imageUrl !== 'string') return;

    const baseImageId = getBaseImageId(imageUrl);
    const qualityScore = getResolutionScore(imageUrl);

    // Only keep if it's higher quality than existing or if it's the first occurrence
    const existingEntry = imageQualityMap.get(baseImageId);
    if (!existingEntry || qualityScore > existingEntry.qualityScore) {
      imageQualityMap.set(baseImageId, {
        url: imageUrl,
        qualityScore: qualityScore
      });
    }
  });

  // Return deduplicated images sorted by quality (highest first)
  const deduplicatedImages = Array.from(imageQualityMap.values())
    .sort((a, b) => b.qualityScore - a.qualityScore)
    .map(entry => entry.url)
    .filter(url => !url.includes("50x50c")); // Extra filter to ensure no thumbnails

  // Log deduplication results if there were duplicates
  if (images.length > deduplicatedImages.length) {
    logger.info(
      `[QueueProcessor] Image deduplication: ${images.length} → ${deduplicatedImages.length} images (removed ${images.length - deduplicatedImages.length} duplicates/thumbnails)`
    );
  }

  return deduplicatedImages;
}

export const listingProcessingQueue = {
  add: (items: StandardizedListingInput[]) => {
    if (items.length > 0) {
      listingQueue.push(...items);
      logger.info(
        `[QueueProcessor] Added ${items.length} items to queue. New size: ${listingQueue.length}`
      );
      processQueue();
    }
  },
};
