import { CronJob } from "cron";
import { prisma } from "../utils/prisma";
import {
  ListingSource,
  ListingIntent,
  StandardizedListing,
} from "../types/listing.types";
import { fetchService } from "../services/scrape.service";
import { processListingsBatchWithOllama } from "../services/ollama.service";
import logger from "../utils/logger";

// Constants for configuration
const BATCH_SIZE = 10; // Process 10 listings at a time
const MAX_RETRIES = 3; // Maximum number of retries for failed operations
const RETRY_DELAY = 1000; // Delay between retries in milliseconds

// Helper function to delay execution
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Helper function to retry failed operations
async function retryOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = MAX_RETRIES
): Promise<T> {
  let lastError: Error | null = null;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      logger.warn(
        `Operation failed (attempt ${i + 1}/${maxRetries}): ${error}`
      );
      if (i < maxRetries - 1) {
        await delay(RETRY_DELAY * Math.pow(2, i)); // Exponential backoff
      }
    }
  }

  throw lastError;
}

// Run every 5 minutes
const job = new CronJob("*/5 * * * *", async () => {
  const startTime = Date.now();
  logger.info("Starting cron job for listing updates");

  try {
    // Step 1: Scrape listings in parallel
    logger.info("Starting parallel scraping for Seattle");
    logger.info("Fetching Craigslist listings...");
    const craigslistListings = await retryOperation(() =>
      fetchService.scrapeCraigslist({
        location: "seattle",
        maxListings: 300,
      })
    );
    logger.info(
      `Successfully scraped ${craigslistListings.length} Craigslist listings`
    );

    logger.info("Fetching Facebook listings...");
    const facebookListings = await retryOperation(() =>
      fetchService.scrapeFacebook({
        groupId: "seattlehousing",
        maxPosts: 300,
      })
    );
    logger.info(
      `Successfully scraped ${facebookListings.length} Facebook listings`
    );

    // Combine all listings
    const allListings = [...craigslistListings, ...facebookListings];
    logger.info(`Total listings scraped: ${allListings.length}`);

    // Step 2: Process listings in batches
    logger.info(
      `Processing ${allListings.length} listings in batches of ${BATCH_SIZE}`
    );
    const standardizedListings = await processListingsBatchWithOllama(
      allListings,
      BATCH_SIZE
    );
    logger.info(
      `Successfully standardized ${standardizedListings.length} listings`
    );

    // Step 3: Database operations
    logger.info("Starting database operations");

    // Use a transaction to ensure atomicity
    await prisma.$transaction(async (tx) => {
      // Delete all existing listings
      logger.info("Deleting existing listings");
      const deletedCount = await tx.listing.deleteMany({});
      logger.info(`Deleted ${deletedCount.count} existing listings`);

      // Insert new listings in batches
      logger.info(`Inserting ${standardizedListings.length} new listings`);
      for (let i = 0; i < standardizedListings.length; i += BATCH_SIZE) {
        const batch = standardizedListings.slice(i, i + BATCH_SIZE);
        logger.info(
          `Processing batch ${i / BATCH_SIZE + 1} of ${Math.ceil(
            standardizedListings.length / BATCH_SIZE
          )}`
        );
        await Promise.all(
          batch.map((listing) =>
            tx.listing.create({
              data: {
                title: listing.title,
                description: listing.description,
                price: listing.price.toString(),
                property_type: "apartment",
                bedrooms: listing.rooms,
                bathrooms: listing.bathrooms,
                location: `${listing.address.city}, ${listing.address.state}`,
                available_from: listing.availableFrom.toISOString(),
                available_until: listing.availableTo.toISOString(),
                utilities_included: listing.amenities.includes("utilities"),
                parking: listing.parking,
                gender_preference: listing.gender_preference,
                post_time: listing.post_time,
                post_url: listing.post_url,
                image_url: listing.images,
                source: listing.post_url.includes("craigslist")
                  ? "craigslist"
                  : "facebook",
                intent: "OFFERING",
                created_at: new Date(),
                updated_at: new Date(),
              },
            })
          )
        );
        logger.info(`Successfully inserted batch ${i / BATCH_SIZE + 1}`);
      }
    });

    const endTime = Date.now();
    const duration = (endTime - startTime) / 1000;
    logger.info(
      `Cron job completed successfully in ${duration} seconds. Processed ${standardizedListings.length} listings.`
    );
  } catch (error) {
    logger.error("Error in cron job:", error);
    // You might want to add error reporting/alerting here
  }
});

// Start the cron job
job.start();
logger.info("Cron job started (running every 5 minutes)");
