
import {
  ListingSource,
  Listing as PrismaListing,
  Feed as PrismaFeed,
  ContactMethod, 
  ListingIntent,
} from "@prisma/client";
import { StandardizedListing } from "../types/listing.types.js";
import { scrapeAndProcessUrl } from "./scraping.service.js";
import { prisma } from "../utils/prisma.js";
import logger from "../utils/logger.js";
import crypto from "crypto";

/**
 * Creates a new feed with a user-defined name (alias) and returns its ID and initial listings.
 */
export async function createFeed(
  name: string, 
  sourceUrl: string,
  userId: string
): Promise<{ feed: PrismaFeed; listings: PrismaListing[] }> {
  logger.info(
    `Attempting to create feed with name "${name}" for URL: ${sourceUrl}, User ID: ${userId}`
  );
  try {
    const urlObject = new URL(sourceUrl);

    urlObject.searchParams.delete("format");
    urlObject.hash = "";
    const baseUrl = urlObject.toString();

    const feedInternalId = crypto.randomBytes(12).toString("hex"); 

    // Upsert Source: Find or create a general source entry for this Craigslist domain/city
    // The 'name' for the Source could be more generic, e.g., "Craigslist Seattle"
    const sourceUrlHostname = urlObject.hostname; // e.g., "seattle.craigslist.org"
    const sourceCity = sourceUrlHostname.split(".")[0] || "unknown_city";
    const sourceDefaultName = `Craigslist Search - ${sourceCity}`;
    let sourceRecord = await prisma.source.findUnique({
      where: { url: baseUrl },
    });

    if (!sourceRecord) {
      sourceRecord = await prisma.source.create({
        data: {
          type: ListingSource.craigslist, // Assuming this flow is for Craigslist
          name: `Craigslist - ${name}`,
          url: baseUrl,
          city: sourceCity,
        },
      });
      logger.info(`Created new Source record with ID: ${sourceRecord.id}`);
    } else {
      logger.info(`Using existing Source record with ID: ${sourceRecord.id}`);
    }

    const feed = await prisma.feed.create({
      data: {
        id: feedInternalId,
        name: name, 
        url: baseUrl,
        userId,
        sourceId: sourceRecord.id,
      },
    });
    logger.info(
      `Successfully created Feed record with ID: ${feed.id}, Name: "${feed.name}"`
    );

    logger.info(
      `Starting initial scraping for new feed ID ${feed.id} (URL: ${baseUrl})`
    );
    const processedListingsFromScraper: StandardizedListing[] =
      await scrapeAndProcessUrl(baseUrl, feed.id, userId);
    logger.info(
      `Scraping and processing completed for feed ${feed.id}. Found ${processedListingsFromScraper.length} listings.`
    );

    const savedListings: PrismaListing[] = [];
    for (const standardizedListing of processedListingsFromScraper) {
      if (!standardizedListing || !standardizedListing.postUrl) {
        logger.warn(
          `Skipping an invalid listing from scraper for feed ${feed.id}. Listing: ${JSON.stringify(standardizedListing)}`
        );
        continue;
      }
      const pid =
        standardizedListing.postUrl.split("/").pop()?.replace(".html", "") ||
        crypto
          .createHash("md5")
          .update(standardizedListing.postUrl)
          .digest("hex");
      const casava_id =
        standardizedListing.casavaId || `cl-${sourceCity}-${pid}`;

      const listingDataForDb = {
        casavaId: casava_id,
        sourceId: sourceRecord.id, 
        title: standardizedListing.title,
        description: standardizedListing.description,

        price:
          typeof standardizedListing.price === "number"
            ? standardizedListing.price
            : 0,
        availableFrom: standardizedListing.availableFrom || new Date(), 
        availableTo:
          standardizedListing.availableTo ||
          new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 
        rooms:
          typeof standardizedListing.rooms === "number"
            ? standardizedListing.rooms
            : 1, 
        bathrooms:
          typeof standardizedListing.bathrooms === "number"
            ? standardizedListing.bathrooms
            : 1, 
        amenities: standardizedListing.amenities || [],
        contactMethod: standardizedListing.contactMethod || ContactMethod.OTHER,
        addressStreet: standardizedListing.address?.street || "Not specified",
        addressCity: standardizedListing.address?.city || sourceCity,
        addressState: standardizedListing.address?.state || "N/A",
        addressPostalCode: standardizedListing.address?.postalCode || 0,
        addressCountry: standardizedListing.address?.country || "USA",
        images: standardizedListing.images || [],
        parking: standardizedListing.parking || false,
        genderPreference: standardizedListing.genderPreference || "N/A",
        postTime: standardizedListing.postTime || new Date().toISOString(),
        postUrl: standardizedListing.postUrl,
        source: ListingSource.craigslist,
        intent: standardizedListing.intent || ListingIntent.OFFERING,
        feedId: feed.id, 
        userId: userId, 
      };

      try {
        const upsertedListing = await prisma.listing.upsert({
          where: { postUrl: listingDataForDb.postUrl },
          create: listingDataForDb,
          update: { ...listingDataForDb, updatedAt: new Date() },
        });
        savedListings.push(upsertedListing);
      } catch (dbError) {
        logger.error(
          `DB Upsert Error for listing ${listingDataForDb.postUrl} (Feed: ${feed.id}): ${(dbError as Error).message}`,
          { stack: (dbError as Error).stack }
        );
      }
    }

    logger.info(
      `Initial processing for feed ${feed.id} saved ${savedListings.length} listings to the database.`
    );

    return { feed, listings: savedListings };
  } catch (error) {
    logger.error(
      `Error in createFeed service for URL "${sourceUrl}", User ID "${userId}": ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    // Consider re-throwing a more specific error or a wrapped error
    throw error;
  }
}

// --- Other feed service functions (getFeedById, updateFeed, getUserFeeds, deleteFeed) ---
// Ensure they are robust and handle user authorization correctly.

/**
 * Gets a feed by ID, ensuring it belongs to the user
 */
export async function getFeedById(
  feedId: string,
  userId: string
): Promise<PrismaFeed | null> {
  logger.debug(`Workspaceing feed by ID: ${feedId} for User ID: ${userId}`);
  try {
    const feed = await prisma.feed.findFirst({
      where: { id: feedId, userId }, 
      include: {
        source: true,
        listings: {
          orderBy: { createdAt: "desc" },
          take: 10, 
        },
      },
    });
    if (feed) {
      logger.info(`Feed found: ${feed.id}, Name: ${feed.name}`);
    } else {
      logger.warn(
        `Feed not found or not authorized for ID: ${feedId}, User ID: ${userId}`
      );
    }
    return feed;
  } catch (error) {
    logger.error(
      `Error getting feed by ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}

/**
 * Updates a feed's metadata (e.g., name)
 */
export async function updateFeed(
  feedId: string,
  userId: string,
  data: { name?: string; url?: string } // 'url' might be the craigslistUrl if you allow changing it
): Promise<PrismaFeed | null> {
  logger.info(
    `Updating feed ID: ${feedId} for User ID: ${userId} with data: ${JSON.stringify(data)}`
  );
  try {
    // First, verify the feed belongs to the user
    const existingFeed = await prisma.feed.findFirst({
      where: { id: feedId, userId },
    });

    if (!existingFeed) {
      logger.warn(
        `Feed not found or user ${userId} not authorized to update feed ${feedId}.`
      );
      return null;
    }


    const updateData: Partial<PrismaFeed> = { updatedAt: new Date() };
    if (data.name) updateData.name = data.name;
    if (data.url) {
      // If URL changes, might need to update the associated Source record
      // or re-scrape. For now, just updating the feed's URL.
      updateData.url = data.url;
    }

    const updatedFeed = await prisma.feed.update({
      where: { id: feedId },
      data: updateData,
    });
    logger.info(`Feed ${feedId} updated successfully.`);
    return updatedFeed;
  } catch (error) {
    logger.error(
      `Error updating feed ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}

/**
 * Gets all feeds for a user
 */
export async function getUserFeeds(userId: string): Promise<PrismaFeed[]> {
  logger.debug(`Workspaceing all feeds for User ID: ${userId}`);
  try {
    const feeds = await prisma.feed.findMany({
      where: { userId },
      include: {
        source: true,
        _count: {
          // Efficiently count related listings
          select: { listings: true },
        },
      },
      orderBy: {
        createdAt: "desc", // Show newest feeds first
      },
    });
    logger.info(`Found ${feeds.length} feeds for User ID: ${userId}.`);
    return feeds;
  } catch (error) {
    logger.error(
      `Error getting user feeds for User ID ${userId}: ${(error as Error).message}`
    );
    throw error;
  }
}

/**
 * Deletes a feed and its associated listings (due to onDelete: Cascade in Prisma schema for listings)
 */
export async function deleteFeed(
  feedId: string,
  userId: string
): Promise<boolean> {
  logger.info(`Attempting to delete feed ID: ${feedId} for User ID: ${userId}`);
  try {
    // Verify feed belongs to user before deleting
    const feed = await prisma.feed.findFirst({
      where: { id: feedId, userId },
    });

    if (!feed) {
      logger.warn(
        `Feed ${feedId} not found or user ${userId} not authorized to delete.`
      );
      return false; // Or throw an error
    }

    // Deletion will also cascade to Listings due to schema relation
    await prisma.feed.delete({
      where: { id: feedId },
    });
    logger.info(
      `Feed ${feedId} and its associated listings deleted successfully.`
    );
    return true;
  } catch (error) {
    logger.error(
      `Error deleting feed ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}
