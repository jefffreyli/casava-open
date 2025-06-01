import {
  ListingSource,
  Listing as PrismaListing,
  Feed as PrismaFeed,
  ContactMethod,
  ListingIntent,
  InitialScrapeStatus,
  ScrapeStatus,
  Prisma,
} from "@prisma/client";
import { StandardizedListing } from "../types/listing.types.js";
import {
  scrapeAndProcessUrl,
  fetchLatestListingIdentifiersFromFeed,
} from "./scraping.service.js";
import { prisma } from "../utils/prisma.js";
import logger from "../utils/logger.js";
import crypto from "crypto";

export async function createFeed(
  name: string,
  sourceUrl: string,
  userId: string
): Promise<{ feed: PrismaFeed; listings: PrismaListing[] }> {
  logger.info(
    `Attempting to create feed with name "${name}" for URL: ${sourceUrl}, User ID: ${userId}`
  );
  let newFeedRecord: PrismaFeed | null = null;

  try {
    const urlObject = new URL(sourceUrl);
    urlObject.searchParams.delete("format");
    urlObject.hash = "";
    const baseUrl = urlObject.toString();

    const feedInternalId = crypto.randomBytes(12).toString("hex");
    const sourceUrlHostname = urlObject.hostname;
    const sourceCity = sourceUrlHostname.split(".")[0] || "unknown_city";

    let sourceRecord = await prisma.source.findUnique({
      where: { url: baseUrl },
    });

    if (!sourceRecord) {
      sourceRecord = await prisma.source.create({
        data: {
          type: ListingSource.craigslist,
          name: `Craigslist - ${name}`, // More specific name
          url: baseUrl,
          city: sourceCity,
        },
      });
      logger.info(`Created new Source record with ID: ${sourceRecord.id}`);
    } else {
      logger.info(`Using existing Source record with ID: ${sourceRecord.id}`);
    }

    newFeedRecord = await prisma.feed.create({
      data: {
        id: feedInternalId,
        name: name,
        url: baseUrl,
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
      `Successfully created Feed record with ID: ${newFeedRecord.id}, Name: "${newFeedRecord.name}", Initial Status: PENDING, Cron Enabled: true`
    );

    // Asynchronously start scraping and processing.
    scrapeAndProcessUrl(
      baseUrl,
      newFeedRecord.id,
      userId,
      sourceRecord.id,
      sourceCity
    )
      .then((processedListingsFromScraper) => {
        logger.info(
          `[FeedService] Initial scrape for feed ${
            newFeedRecord!.id
          } completed in background. Found ${
            processedListingsFromScraper.length
          } listings.`
        );
        // After successful initial scrape, update the snapshot
        if (newFeedRecord) {
          fetchLatestListingIdentifiersFromFeed(newFeedRecord, 10)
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
      })
      .catch(async (error) => {
        logger.error(
          `[FeedService] Background initial scrape for feed ${
            newFeedRecord!.id
          } failed: ${(error as Error).message}`,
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
    if (data.url) updateData.url = data.url;
    if (data.cronEnabled !== undefined)
      updateData.cronEnabled = data.cronEnabled;
    if (data.cronSchedule) updateData.cronSchedule = data.cronSchedule;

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

export async function getUserFeeds(userId: string): Promise<PrismaFeed[]> {
  logger.debug(`Workspaceing all feeds for User ID: ${userId}`);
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

    await prisma.listing.deleteMany({
      where: { feedId: feedId },
    });
    logger.info(`Listings associated with feed ${feedId} deleted.`);

    await prisma.feed.delete({
      where: { id: feedId },
    });
    logger.info(`Feed ${feedId} deleted successfully.`);
    return true;
  } catch (error) {
    logger.error(
      `Error deleting feed ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}

export async function getActiveCronFeeds(): Promise<
  Prisma.FeedGetPayload<{ include: { user: true; source: true } }>[]
> {
  logger.debug("[FeedService] Fetching active cron-enabled feeds.");
  try {
    const feeds = await prisma.feed.findMany({
      where: {
        cronEnabled: true,
        // Optionally filter by nextScrapeAt <= now if you manage that field actively
      },
      include: {
        user: true, // To get user's email for notifications
        source: true, // To get the source URL for scraping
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
    // Not re-throwing, as cron job might continue with other feeds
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
          status === ScrapeStatus.IDLE) && { lastScrapeError: null }), // Clear error on success/idle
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
