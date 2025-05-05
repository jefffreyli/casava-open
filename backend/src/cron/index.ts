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

// Run every 5 minutes for testing
const job = new CronJob("*/5 * * * *", async () => {
  logger.info("Starting cron job for listing updates");

  try {
    // Scrape Craigslist listings
    logger.info("Scraping Craigslist listings for seattle");
    const craigslistListings = await fetchService.scrapeCraigslist({
      location: "seattle",
      maxListings: 5,
    });

    logger.info("Scraping Craigslist listings for nyc");
    const nycCraigslistListings = await fetchService.scrapeCraigslist({
      location: "nyc",
      maxListings: 5,
    });

    // Scrape Facebook listings
    logger.info("Scraping Facebook listings for group seattlehousing");
    const seattleFacebookListings = await fetchService.scrapeFacebook({
      groupId: "seattlehousing",
      maxPosts: 5,
    });

    logger.info("Scraping Facebook listings for group nycapartments");
    const nycFacebookListings = await fetchService.scrapeFacebook({
      groupId: "nycapartments",
      maxPosts: 5,
    });

    // Combine all listings
    const allListings = [
      ...craigslistListings,
      ...nycCraigslistListings,
      ...seattleFacebookListings,
      ...nycFacebookListings,
    ];

    logger.info(`Processing ${allListings.length} listings in batches`);

    // Process listings in batches of 5
    const standardizedListings = await processListingsBatchWithOllama(
      allListings,
      5
    );

    // Get existing external IDs
    const existingExternalIds = await prisma.listing.findMany({
      select: { external_id: true },
    });
    const existingIdsSet = new Set(
      existingExternalIds.map((l) => l.external_id)
    );

    // Filter out existing listings and create new ones
    const newListings = standardizedListings.filter(
      (listing) => !existingIdsSet.has(listing.id)
    );

    // Create new listings in the database
    for (const listing of newListings) {
      try {
        await prisma.listing.create({
          data: {
            title: listing.title,
            description: listing.description,
            price: listing.price.toString(),
            property_type: "apartment",
            bedrooms: listing.rooms,
            bathrooms: listing.bathrooms,
            location: listing.location,
            available_from: listing.availableFrom,
            available_until: listing.availableTo,
            utilities_included: listing.utilities,
            post_time: new Date().toISOString(),
            post_url: listing.url || "Not available",
            image_url: listing.images,
            source: (listing.url && listing.url.includes("craigslist"))
              ? ListingSource.CRAIGSLIST
              : ListingSource.FACEBOOK,
            intent: ListingIntent.OFFERING,
            external_id: listing.id,
            created_at: new Date(),
            updated_at: new Date(),
          },
        });
      } catch (error) {
        logger.error(`Failed to create listing: ${error}`);
        continue;
      }
    }

    // Delete listings that are no longer available
    const currentExternalIds = new Set(standardizedListings.map((l) => l.id));
    await prisma.listing.deleteMany({
      where: {
        external_id: {
          notIn: Array.from(currentExternalIds),
        },
      },
    });

    logger.info(
      `Successfully processed ${standardizedListings.length} listings, added ${newListings.length} new listings`
    );
  } catch (error) {
    logger.error("Error in cron job:", error);
  }
});

// Start the cron job
job.start();
logger.info("Starting cron job in test mode (running every 5 minutes)");
