import { fetchService } from "../services/scrape.service";
import { listingService } from "../services/listing.service";
import {
  ListingSource,
  CraigslistListing,
  FacebookPost,
  Listing,
  ListingIntent,
} from "../types";
import { prisma } from "../utils/prisma";
import logger from "../utils/logger";

// CRON job that runs every 5 minutes for testing
// 1. Scrapes Craigslist and Facebook listings
// 2. Filters out existing listings
// 3. Deletes outdated listings
// 4. Processes and adds new listings to the database

const CITIES = ["seattle", "nyc"]; // Add more cities as needed
const FACEBOOK_GROUPS = [
  "seattlehousing", // Add actual Facebook group IDs
  "nycapartments", // Add actual Facebook group IDs
];

// Helper function to convert FacebookPost to Listing
function convertFacebookPostToListing(post: FacebookPost): Listing {
  const now = new Date();
  const availableFrom = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const availableUntil = new Date(now.getFullYear(), now.getMonth() + 2, 1);

  // Extract images from attachments, ensuring they are valid URLs
  const imageUrls =
    post.attachments
      ?.map((att) => {
        const url = att.url || att.photo_image?.uri;
        return url ? url : "";
      })
      .filter((url) => url !== "") || [];

  return {
    id: post.id,
    price: "0", // Default price, can be extracted from text if available
    property_type: "apartment",
    location: "Unknown", // Can be extracted from text if available
    available_from: availableFrom.toISOString(),
    available_until: availableUntil.toISOString(),
    post_time: post.date,
    post_url: post.url,
    image_url: imageUrls,
    description: post.text,
    source: ListingSource.FACEBOOK,
    intent: ListingIntent.OFFERING,
    external_id: post.id,
    created_at: now,
    updated_at: now,
    title: post.text.split("\n")[0] || "Facebook Listing", // Use first line as title
  };
}

async function runCronJob() {
  try {
    logger.info("Starting cron job for listing updates");

    // Step 1: Scrape listings from all sources
    const allListings: Listing[] = [];

    // Scrape Craigslist listings for each city
    for (const city of CITIES) {
      logger.info(`Scraping Craigslist listings for ${city}`);
      const craigslistListings = await fetchService.scrapeCraigslist({
        location: city,
        maxListings: 35,
      });
      allListings.push(...craigslistListings);
    }

    // Scrape Facebook listings for each group
    for (const groupId of FACEBOOK_GROUPS) {
      logger.info(`Scraping Facebook listings for group ${groupId}`);
      const facebookPosts = await fetchService.scrapeFacebook({
        groupId,
        maxPosts: 50,
      });
      const facebookListings = facebookPosts.map(convertFacebookPostToListing);
      allListings.push(...facebookListings);
    }

    // Step 2: Filter out existing listings and get new ones
    const existingExternalIds = await prisma.listing.findMany({
      select: {
        external_id: true,
      },
    });
    const existingIdsSet = new Set(
      existingExternalIds.map((l) => l.external_id)
    );
    const newListings = allListings.filter(
      (listing) => !existingIdsSet.has(listing.external_id!)
    );

    // Step 3: Delete listings that are no longer available
    const currentExternalIds = allListings
      .map((l) => l.external_id)
      .filter((id): id is string => id !== undefined);
    const deletedCount = await prisma.listing.deleteMany({
      where: {
        external_id: {
          notIn: currentExternalIds,
          not: null, // Only delete listings with non-null external_id
        },
      },
    });
    logger.info(`Deleted ${deletedCount.count} outdated listings`);

    // Step 4: Add new listings to the database
    if (newListings.length > 0) {
      await prisma.listing.createMany({
        data: newListings,
        skipDuplicates: true,
      });
      logger.info(`Added ${newListings.length} new listings to the database`);
    } else {
      logger.info("No new listings to add");
    }

    logger.info("Cron job completed successfully");
  } catch (error) {
    logger.error("Error in cron job:", error);
    throw error;
  }
}

// Run the cron job immediately and then every 5 minutes for testing
logger.info("Starting cron job in test mode (running every 5 minutes)");
runCronJob();
setInterval(runCronJob, 5 * 60 * 1000); // Run every 5 minutes for testing
