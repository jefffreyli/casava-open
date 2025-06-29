// backend/src/services/processing/queue.service.ts
import { batchProcessListings } from "./processing.service.js";
import { StandardizedListingInput } from "../../sources/IScraper.js";
import { prisma } from "../../utils/prisma.js";
import {
  InitialScrapeStatus,
  ScrapeStatus,
  ListingSource,
} from "@prisma/client";
import { StandardizedListing } from "../../types/listing.types.js";
import { embeddingService } from "../embedding.service.js";
import logger from "../../utils/logger.js";
import pLimit from "p-limit";
import crypto from "crypto";

// --- CONFIGURATION FOR UPGRADED (PAID) GEMINI PLAN ---
const UPGRADED_CONCURRENT_REQUESTS = 20;
const UPGRADED_BATCH_SIZE = 10;
const UPGRADED_DELAY_MS = 200;

// --- STATE MANAGEMENT ---
const listingQueue: StandardizedListingInput[] = [];
let isProcessing = false;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
          initialScrapeStatus: InitialScrapeStatus.PROCESSING_LISTINGS,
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
          initialScrapeStatus: InitialScrapeStatus.COMPLETED,
          initialScrapeProgress: 100,
          initialScrapeMessage:
            "No valid sublease listings found after filtering.",
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
          lastScrapedAt: new Date(),
        },
      });
      return;
    }

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.SAVING_LISTINGS,
        initialScrapeProgress: 90,
        initialScrapeMessage: `Saving ${subleaseListings.length} sublease listings...`,
      },
    });

    // Save ONLY sublease listings to database
    const listingsToSave = subleaseListings.map((listing) => ({
      casavaId:
        listing.casavaId ||
        `processed-${feedId}-${crypto.randomBytes(8).toString("hex")}`,
      sourceId:
        listing.sourceId ||
        listing.postUrl?.split("/").pop()?.replace(".html", "") ||
        crypto.randomBytes(8).toString("hex"),
      title: listing.title || "Untitled Listing",
      description: listing.description || "No description provided.",
      price: typeof listing.price === "string" ? parseFloat(listing.price.replace(/[^0-9.]/g, '')) || 0 : 0,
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
      amenities: Array.isArray(listing.amenities) ? listing.amenities : [],
      contactMethod: listing.contactMethod || "OTHER",
      addressStreet: listing.address?.street || "Not specified",
      addressCity: listing.address?.city || "Unknown City",
      addressState: listing.address?.state || "N/A",
      addressPostalCode:
        typeof listing.address?.postalCode === "number"
          ? listing.address.postalCode
          : 0,
      addressCountry: listing.address?.country || "USA",
      images: Array.isArray(listing.images) ? listing.images : [],
      parking: listing.parking !== undefined ? Boolean(listing.parking) : null,
      genderPreference: listing.genderPreference || null,
      postTime: new Date(listing.postTime).toISOString(),
      postUrl: listing.postUrl,
      source: (listing.source as ListingSource) || ListingSource.craigslist,
      intent: listing.intent || "OFFERING",
      isSubleaseListing:
        typeof listing.isSubleaseListing === "boolean"
          ? listing.isSubleaseListing
          : true,
      feedId: feedId,
    }));

    // Create the listings in a transaction
    const createdListings = await prisma.$transaction(
      listingsToSave.map((listing) =>
        prisma.listing.upsert({
          where: {
            casavaId: listing.casavaId,
          },
          update: {
            title: listing.title,
            description: listing.description,
            price: listing.price,
            availableFrom: listing.availableFrom,
            availableTo: listing.availableTo,
            rooms: listing.rooms,
            bathrooms: listing.bathrooms,
            amenities: listing.amenities,
            contactMethod: listing.contactMethod,
            addressStreet: listing.addressStreet,
            addressCity: listing.addressCity,
            addressState: listing.addressState,
            addressPostalCode: listing.addressPostalCode,
            addressCountry: listing.addressCountry,
            images: listing.images,
            parking: listing.parking,
            genderPreference: listing.genderPreference,
            postTime: listing.postTime,
            postUrl: listing.postUrl,
            source: listing.source,
            intent: listing.intent,
          },
          create: listing,
        })
      )
    );

    logger.info(
      `[QueueProcessor] Successfully saved ${createdListings.length} listings for feed ${feedId}`
    );

    // Generate embeddings ONLY for listings that were successfully saved to database
    if (createdListings.length > 0) {
      try {
        await embeddingService.batchProcessEmbeddings(subleaseListings);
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
        initialScrapeStatus: InitialScrapeStatus.COMPLETED,
        initialScrapeProgress: 100,
        initialScrapeMessage: `Successfully saved ${createdListings.length} sublease listings and generated embeddings.`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE,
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
        initialScrapeStatus: InitialScrapeStatus.FAILED,
        initialScrapeMessage: `Error saving listings: ${(
          error as Error
        ).message.substring(0, 250)}`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE,
      },
    });
  }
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
