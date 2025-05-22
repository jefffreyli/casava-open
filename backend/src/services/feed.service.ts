// backend/src/services/feed.service.ts
import {
  ListingSource,
  Listing as PrismaListing,
  Feed as PrismaFeed,
  ContactMethod,
  ListingIntent,
  InitialScrapeStatus, // Import new enum
  ScrapeStatus, // Import existing enum
} from "@prisma/client";
import { StandardizedListing } from "../types/listing.types.js";
import { scrapeAndProcessUrl } from "./scraping.service.js";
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
          name: `Craigslist - ${name}`,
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
        initialScrapeStatus: InitialScrapeStatus.PENDING, // Set initial status
        initialScrapeProgress: 0,
        initialScrapeMessage: "Queued for processing...",
        initialScrapeStartedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE, // Default for recurring scrapes
      },
    });
    logger.info(
      `Successfully created Feed record with ID: ${newFeedRecord.id}, Name: "${newFeedRecord.name}", Initial Status: PENDING`
    );

    // Asynchronously start scraping and processing.
    // No 'await' here, so the API returns quickly.
    // The scraping service will update the feed status in the DB.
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
        // Further actions after background completion can be added here if needed,
        // but primary status updates are handled within scrapeAndProcessUrl.
      })
      .catch(async (error) => {
        logger.error(
          `[FeedService] Background initial scrape for feed ${
            newFeedRecord!.id
          } failed: ${(error as Error).message}`,
          { stack: (error as Error).stack }
        );
        // Ensure the feed status is marked as FAILED if not already done by scrapeAndProcessUrl's own error handling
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

    // Return the initially created feed (with PENDING status) and an empty list of listings for now.
    // The frontend will poll or use SWR to get updated listings and status.
    return { feed: newFeedRecord, listings: [] };
  } catch (error) {
    logger.error(
      `[FeedService] Error in createFeed service for URL "${sourceUrl}", User ID "${userId}": ${
        (error as Error).message
      }`,
      { stack: (error as Error).stack }
    );
    if (newFeedRecord?.id) {
      // If feed was created but subsequent steps failed before backgrounding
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

    const updateData: Partial<PrismaFeed> = { updatedAt: new Date() };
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
