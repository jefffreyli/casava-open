import {
  ListingSource,
  Feed as PrismaFeed,
  InitialScrapeStatus,
  ScrapeStatus,
  Prisma,
  Source as PrismaSource,
  Listing as PrismaListing,
} from "@prisma/client";
import { StandardizedListing } from "../types/listing.types.js";
import {
  scrapeAndProcessUrl,
  fetchLatestListingIdentifiersFromFeed,
} from "./scraping.service.js";
import { prisma } from "../utils/prisma.js";
import logger from "../utils/logger.js";
import crypto from "crypto";

// Map of city identifiers to their Craigslist sublet search URLs
const destinationUrlMap: { [key: string]: string } = {
  seattle: "https://seattle.craigslist.org/search/seattle-wa/sub",
  nyc: "https://newyork.craigslist.org/search/new-york-city/sub",
  austin: "https://austin.craigslist.org/search/austin-tx/sub",
  // ... add other cities and sources
};

// Function to generate a Craigslist search URL from a city name
const getCraigslistUrlForCity = (city: string): string | null => {
  if (!city) return null;
  // Simple normalization: lowercase and remove spaces. E.g., "San Francisco" -> "sanfrancisco"
  const normalizedCity = city.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!normalizedCity) return null;
  return `https://${normalizedCity}.craigslist.org/search/sub`;
};

export async function createFeed(
  name: string,
  destination: string, // 'destination' is now the city name from the frontend
  userId: string
): Promise<{ feed: PrismaFeed; listings: PrismaListing[] }> {
  // Generate the source URL from the destination city name
  const sourceUrl = getCraigslistUrlForCity(destination);

  if (!sourceUrl) {
    throw new Error(`Unsupported or invalid destination city: ${destination}`);
  }

  logger.info(
    `Attempting to create feed with name "${name}" for destination: ${destination} (URL: ${sourceUrl}), User ID: ${userId}`
  );
  let newFeedRecord: PrismaFeed | null = null;

  try {
    const urlObject = new URL(sourceUrl);
    // Basic normalization for Craigslist, Facebook URLs might not need this.
    if (sourceUrl.includes("craigslist.org")) {
      urlObject.searchParams.delete("format"); // Craigslist specific
      urlObject.hash = "";
    }
    const baseUrl = urlObject.toString();

    const feedInternalId = crypto.randomBytes(12).toString("hex");
    const sourceUrlHostname = urlObject.hostname;

    let feedSourceType: ListingSource;
    let sourceDisplayName: string;
    let sourceCity: string;

    if (baseUrl.includes("facebook.com/groups/")) {
      feedSourceType = ListingSource.facebook;
      // Extract group name or use a generic name if hard to get
      const groupPathMatch = baseUrl.match(/facebook\.com\/groups\/([^/?#]+)/);
      const groupIdentifier = groupPathMatch
        ? groupPathMatch[1]
        : "UnknownGroup";
      sourceDisplayName = `Facebook Group - ${groupIdentifier}`;
      // City for Facebook groups is less direct. Could be user-provided or a default.
      // For now, let's use a placeholder or allow it to be set differently.
      sourceCity = "Facebook Group"; // Or derive from user settings, etc.
    } else if (baseUrl.includes("craigslist.org")) {
      feedSourceType = ListingSource.craigslist;
      sourceCity = sourceUrlHostname.split(".")[0] || "unknown_city";
      sourceDisplayName = `Craigslist - ${sourceCity} - ${name}`;
    } else {
      // Default or throw error for unsupported URL
      logger.error(
        `[FeedService] Unsupported URL type for feed creation: ${sourceUrl}`
      );
      throw new Error(
        "Unsupported feed URL type. Only Craigslist and Facebook Group URLs are supported."
      );
    }

    let sourceRecord = await prisma.source.findUnique({
      where: { url: baseUrl }, // Unique by the exact URL provided for the feed
    });

    if (!sourceRecord) {
      sourceRecord = await prisma.source.create({
        data: {
          type: feedSourceType,
          name: sourceDisplayName,
          url: baseUrl, // Storing the potentially normalized URL as the unique key for the Source
          city: sourceCity, // City derived based on source type
        },
      });
      logger.info(
        `Created new Source record with ID: ${sourceRecord.id} of type ${feedSourceType}`
      );
    } else {
      logger.info(
        `Using existing Source record with ID: ${sourceRecord.id} of type ${sourceRecord.type}`
      );
      // Ensure existing source type matches detected type
      if (sourceRecord.type !== feedSourceType) {
        logger.warn(
          `[FeedService] Mismatch between detected feed type (${feedSourceType}) and existing source type (${sourceRecord.type}) for URL ${baseUrl}. Updating source type.`
        );
        sourceRecord = await prisma.source.update({
          where: { id: sourceRecord.id },
          data: {
            type: feedSourceType,
            name: sourceDisplayName,
            city: sourceCity,
          },
        });
      }
    }

    newFeedRecord = await prisma.feed.create({
      data: {
        id: feedInternalId,
        name: name,
        url: baseUrl, // Store the (potentially normalized) URL in the Feed model as well
        userId,
        sourceId: sourceRecord.id,
        initialScrapeStatus: InitialScrapeStatus.PENDING,
        initialScrapeProgress: 0,
        initialScrapeMessage: "Queued for processing...",
        initialScrapeStartedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE,
        cronEnabled: true,
        lastScrapedFirstPageSnapshot: [],
      },
    });
    logger.info(
      `Successfully created Feed record with ID: ${newFeedRecord.id}, Name: "${newFeedRecord.name}", Type: ${feedSourceType}, Initial Status: PENDING, Cron Enabled: true`
    );

    // Asynchronously start scraping and processing.
    // scrapeAndProcessUrl now needs the feedSourceType
    scrapeAndProcessUrl(
      baseUrl, // Use the normalized baseUrl
      newFeedRecord.id,
      userId,
      sourceRecord.id,
      sourceRecord.city, // City from the source record
      feedSourceType // Pass the detected feed source type
    )
      .then(async (processedListingsFromScraper) => {
        // Mark as async
        logger.info(
          `[FeedService] Initial scrape for feed ${
            newFeedRecord!.id
          } (Type: ${feedSourceType}) completed in background. Found ${
            processedListingsFromScraper.length
          } listings.`
        );
        if (newFeedRecord) {
          // Need to fetch the full feed object with its source for fetchLatestListingIdentifiersFromFeed
          const fullFeedForSnapshot = await prisma.feed.findUnique({
            where: { id: newFeedRecord.id },
            include: { source: true },
          });
          if (fullFeedForSnapshot) {
            fetchLatestListingIdentifiersFromFeed(fullFeedForSnapshot, 10)
              .then((snapshot: string[]) => {
                if (snapshot.length > 0 && newFeedRecord) {
                  updateFeedSnapshot(newFeedRecord.id, snapshot);
                }
              })
              .catch((err: Error) =>
                logger.error(
                  `[FeedService] Error fetching initial snapshot for ${
                    newFeedRecord!.id
                  }: ${err.message}`
                )
              );
          }
        }
      })
      .catch(async (error) => {
        logger.error(
          `[FeedService] Background initial scrape for feed ${
            newFeedRecord!.id
          } (Type: ${feedSourceType}) failed: ${(error as Error).message}`,
          { stack: (error as Error).stack }
        );
        await prisma.feed.update({
          where: { id: newFeedRecord!.id },
          data: {
            initialScrapeStatus: InitialScrapeStatus.FAILED,
            initialScrapeMessage: `Background processing failed: ${(
              error as Error
            ).message.substring(0, 250)}`,
            initialScrapeEndedAt: new Date(),
            scrapeStatus: ScrapeStatus.IDLE,
          },
        });
      });

    return { feed: newFeedRecord, listings: [] };
  } catch (error) {
    logger.error(
      `[FeedService] Error in createFeed service for URL "${sourceUrl}", User ID "${userId}": ${
        (error as Error).message
      }`,
      { stack: (error as Error).stack }
    );
    if (newFeedRecord?.id) {
      await prisma.feed.update({
        where: { id: newFeedRecord.id },
        data: {
          initialScrapeStatus: InitialScrapeStatus.FAILED,
          initialScrapeMessage: `Setup failed: ${(
            error as Error
          ).message.substring(0, 250)}`,
          initialScrapeEndedAt: new Date(),
        },
      });
    }
    throw error;
  }
}

// ... (other functions in feed.service.ts like getFeedById, updateFeed, etc., remain mostly unchanged but ensure they include the `source` when fetching feeds if needed by other parts of the system)

export async function getFeedById(
  feedId: string,
  userId: string
): Promise<
  (PrismaFeed & { source: PrismaSource; _count: { listings: number } }) | null
> {
  // Adjusted return type
  logger.debug(`Fetching feed by ID: ${feedId} for User ID: ${userId}`);
  try {
    const feed = await prisma.feed.findFirst({
      where: { id: feedId, userId },
      include: {
        source: true, // Crucial for knowing the type (Craigslist/Facebook)
        listings: {
          // Optional: include some recent listings if needed directly
          orderBy: { createdAt: "desc" },
          take: 5,
        },
        _count: { select: { listings: true } },
      },
    });
    if (feed) {
      logger.info(
        `Feed found: ${feed.id}, Name: ${feed.name}, Type: ${feed.source.type}`
      );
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

export async function getActiveCronFeeds(): Promise<
  (PrismaFeed & {
    user: { email: string | null } | null;
    source: PrismaSource;
  })[]
> {
  logger.debug("[FeedService] Fetching active cron-enabled feeds.");
  try {
    const feeds = await prisma.feed.findMany({
      where: {
        cronEnabled: true,
        // Optionally filter by nextScrapeAt <= now if you manage that field actively
      },
      include: {
        user: { select: { email: true } }, // To get user's email for notifications
        source: true, // To get the source URL and TYPE for scraping
      },
    });
    logger.info(
      `[FeedService] Found ${feeds.length} active cron-enabled feeds.`
    );
    return feeds;
  } catch (error) {
    logger.error(
      `[FeedService] Error fetching active cron feeds: ${
        (error as Error).message
      }`
    );
    throw error; // Re-throw to be handled by cron job
  }
}

// --- Other existing functions like updateFeed, getUserFeeds, deleteFeed, updateFeedSnapshot, updateFeedStatus remain largely the same ---
// Ensure getUserFeeds also includes the source type.
export async function getUserFeeds(
  userId: string
): Promise<
  (PrismaFeed & { source: PrismaSource; _count: { listings: number } })[]
> {
  logger.debug(`Fetching all feeds for User ID: ${userId}`);
  try {
    const feeds = await prisma.feed.findMany({
      where: { userId },
      include: {
        source: true,
        _count: {
          select: { listings: true },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    logger.info(`Found ${feeds.length} feeds for User ID: ${userId}.`);
    return feeds;
  } catch (error) {
    logger.error(
      `Error getting user feeds for User ID ${userId}: ${
        (error as Error).message
      }`
    );
    throw error;
  }
}

// updateFeed, deleteFeed, updateFeedSnapshot, updateFeedStatus remain unchanged from your provided code
// For brevity, I'm not re-listing them here, but they should be in the actual file.
export async function updateFeed(
  feedId: string,
  userId: string,
  data: {
    name?: string;
    url?: string;
    cronEnabled?: boolean;
    cronSchedule?: string;
  }
): Promise<PrismaFeed | null> {
  logger.info(
    `Updating feed ID: ${feedId} for User ID: ${userId} with data: ${JSON.stringify(
      data
    )}`
  );
  try {
    const existingFeed = await prisma.feed.findFirst({
      where: { id: feedId, userId },
    });

    if (!existingFeed) {
      logger.warn(
        `Feed not found or user ${userId} not authorized to update feed ${feedId}.`
      );
      return null;
    }

    const updateData: Partial<Prisma.FeedUpdateInput> = {
      updatedAt: new Date(),
    };
    if (data.name) updateData.name = data.name;
    if (data.url) {
      // If URL changes, we might need to re-evaluate the source.
      updateData.url = data.url;
      // Potentially re-detect source type and update sourceId if URL changes significantly
      // For now, keeping it simple: if URL changes, user should be aware of source implications.
    }
    if (data.cronEnabled !== undefined)
      updateData.cronEnabled = data.cronEnabled;
    if (data.cronSchedule) updateData.cronSchedule = data.cronSchedule;

    const updatedFeed = await prisma.feed.update({
      where: { id: feedId },
      data: updateData,
      include: { source: true }, // Include source for immediate feedback if needed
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

export async function deleteFeed(
  feedId: string,
  userId: string
): Promise<boolean> {
  logger.info(`Attempting to delete feed ID: ${feedId} for User ID: ${userId}`);
  try {
    const feed = await prisma.feed.findFirst({
      where: { id: feedId, userId },
    });

    if (!feed) {
      logger.warn(
        `Feed ${feedId} not found or user ${userId} not authorized to delete.`
      );
      return false;
    }

    // Prisma cascading delete should handle listings if schema is set up correctly.
    // Explicitly deleting listings first if not using cascade or for logging:
    const deletedListings = await prisma.listing.deleteMany({
      where: { feedId: feedId },
    });
    logger.info(
      `${deletedListings.count} listings associated with feed ${feedId} deleted.`
    );

    await prisma.feed.delete({
      where: { id: feedId },
    });
    logger.info(`Feed ${feedId} deleted successfully.`);
    // Optionally, check if the Source record is still used by other feeds. If not, it could be deleted.
    // This adds complexity, so typically sources are kept.
    return true;
  } catch (error) {
    logger.error(
      `Error deleting feed ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}

export async function updateFeedSnapshot(
  feedId: string,
  snapshot: string[]
): Promise<void> {
  logger.info(
    `[FeedService] Updating snapshot for feed ID: ${feedId}. Snapshot size: ${snapshot.length}`
  );
  try {
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        lastScrapedFirstPageSnapshot: snapshot,
        lastScrapedAt: new Date(), // Also update lastScrapedAt time
      },
    });
    logger.debug(
      `[FeedService] Snapshot updated successfully for feed ID: ${feedId}.`
    );
  } catch (error) {
    logger.error(
      `[FeedService] Error updating snapshot for feed ID ${feedId}: ${
        (error as Error).message
      }`
    );
  }
}

export async function updateFeedStatus(
  feedId: string,
  status: ScrapeStatus,
  message?: string
): Promise<void> {
  logger.info(
    `[FeedService] Updating status for feed ID: ${feedId} to ${status}. Message: ${
      message || "N/A"
    }`
  );
  try {
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        scrapeStatus: status,
        ...(message && { lastScrapeError: message }),
        ...((status === ScrapeStatus.SUCCESS ||
          status === ScrapeStatus.IDLE) && { lastScrapeError: null }),
      },
    });
  } catch (error) {
    logger.error(
      `[FeedService] Error updating status for feed ID ${feedId}: ${
        (error as Error).message
      }`
    );
  }
}
