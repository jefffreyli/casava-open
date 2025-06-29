// backend/src/cron/index.ts
import { CronJob } from "cron";
import { prisma } from "../utils/prisma.js";
import { getScraper } from "../sources/scraperFactory.js";
import { listingProcessingQueue } from "../services/processing/queue.service.js";
import { emailService } from "../services/email.service.js";
import * as feedService from "../services/feed.service.js";
import logger from "../utils/logger.js";
import {
  ScrapeStatus,
  Feed as PrismaFeed,
  Source as PrismaSource,
} from "@prisma/client";
import pLimit from "p-limit";

const HOURLY_CRON_SCHEDULE = "*/10 * * * *"; // Run every 10 minutes for testing
const MAX_NEW_LISTINGS_TO_PROCESS_PER_CRON_RUN = 15;
const CONCURRENT_FEED_CHECKS = 3;
const MAX_ITEMS_FOR_CHANGE_CHECK = 25; // Maximum number of items to check for changes in a feed
const CONCURRENT_DETAIL_FETCHES_CRON = 10; // Increased for better performance

const CRON_JOB_LOCK_KEY = "hourly_feed_check_cron";
let isCronJobRunning = false;

async function acquireLock(): Promise<boolean> {
  if (isCronJobRunning) {
    logger.info(
      `[CronJob] Previous job for ${CRON_JOB_LOCK_KEY} is still running. Skipping new run.`
    );
    return false;
  }
  isCronJobRunning = true;
  logger.info(`[CronJob] Acquired lock for ${CRON_JOB_LOCK_KEY}.`);
  return true;
}

function releaseLock(): void {
  isCronJobRunning = false;
  logger.info(`[CronJob] Released lock for ${CRON_JOB_LOCK_KEY}.`);
}

/**
 * Normalize URLs for consistent comparison across different platforms
 */
function normalizeUrlForComparison(url: string, sourceType: string): string {
  if (!url) return url;

  try {
    const urlObj = new URL(url);

    switch (sourceType) {
      case "craigslist":
        // Remove query parameters that change frequently
        return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;

      case "facebook":
      case "facebook-apify":
        // Keep path, remove query params
        return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;

      case "airbnb":
        // Remove session-specific parameters
        return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;

      case "rednote-apify":
        // Keep basic structure
        return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;

      default:
        return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;
    }
  } catch (e) {
    return url;
  }
}

/**
 * Process a single feed for new listings
 */
async function processFeedForNewListings(
  feed: PrismaFeed & {
    source: PrismaSource;
    user: { email: string | null } | null;
  }
): Promise<{ newListingsCount: number; success: boolean }> {
  const startTime = Date.now();
  let newListingsCount = 0;

  try {
    logger.info(
      `[CronJob] Processing feed: ${feed.name} (ID: ${feed.id}, Type: ${feed.source.type})`
    );

    await feedService.updateFeedStatus(
      feed.id,
      ScrapeStatus.RUNNING,
      "Cron check started - fetching latest items"
    );

    // Get the appropriate scraper for this source type
    const scraper = getScraper(feed.source);

    // Fetch latest items from the source
    const latestRawItems = await scraper.getLatestItems(
      feed.source,
      MAX_ITEMS_FOR_CHANGE_CHECK
    );

    if (latestRawItems.length === 0) {
      logger.info(
        `[CronJob] No items found for feed ${feed.id} (${feed.name}). Skipping processing.`
      );
      await feedService.updateFeedStatus(
        feed.id,
        ScrapeStatus.IDLE,
        "No items found during cron check"
      );
      await prisma.feed.update({
        where: { id: feed.id },
        data: { lastScrapedAt: new Date() },
      });
      return { newListingsCount: 0, success: true };
    }

    // Extract URLs and normalize them for comparison
    const latestUrls = latestRawItems.map((item) =>
      normalizeUrlForComparison(item.url, feed.source.type)
    );

    // Get the previous snapshot
    const oldSnapshot = feed.lastScrapedFirstPageSnapshot || [];
    const normalizedOldSnapshot = oldSnapshot.map((url) =>
      normalizeUrlForComparison(url, feed.source.type)
    );

    // Find new listings (not in previous snapshot)
    const newListingUrls: string[] = [];
    const newRawItems: any[] = [];

    for (let i = 0; i < latestRawItems.length; i++) {
      const rawItem = latestRawItems[i];
      const normalizedUrl = normalizeUrlForComparison(
        rawItem.url,
        feed.source.type
      );

      if (!normalizedOldSnapshot.includes(normalizedUrl)) {
        newListingUrls.push(rawItem.url);
        newRawItems.push(rawItem);
      }
    }

    if (newRawItems.length === 0) {
      logger.info(
        `[CronJob] No new listings found for feed ${feed.id} (${feed.name}) based on snapshot comparison.`
      );
      await feedService.updateFeedStatus(
        feed.id,
        ScrapeStatus.IDLE,
        "No new listings found during cron check"
      );
      await prisma.feed.update({
        where: { id: feed.id },
        data: { lastScrapedAt: new Date() },
      });
      return { newListingsCount: 0, success: true };
    }

    logger.info(
      `[CronJob] Found ${newRawItems.length} new potential listings for feed ${feed.id} (${feed.name})`
    );

    // Limit the number of new listings to process
    const limitedNewItems = newRawItems.slice(
      0,
      MAX_NEW_LISTINGS_TO_PROCESS_PER_CRON_RUN
    );

    await feedService.updateFeedStatus(
      feed.id,
      ScrapeStatus.RUNNING,
      `Processing ${limitedNewItems.length} new listings`
    );

    // Process each new item to get detailed information
    const processedItems: any[] = [];
    const limitDetailFetch = pLimit(CONCURRENT_DETAIL_FETCHES_CRON);

    const detailPromises = limitedNewItems.map((rawItem) =>
      limitDetailFetch(async () => {
        try {
          // Get detailed information for the item
          const detailedItem = await scraper.getItemDetails(rawItem, feed.id);

          if (!detailedItem.scrapedSuccessfully) {
            logger.warn(
              `[CronJob] Failed to get details for item ${rawItem.url} in feed ${feed.id}`
            );
            return null;
          }

          // Use the scraper's normalize method if available
          if (scraper.normalize) {
            const normalizedItem = await scraper.normalize(
              detailedItem,
              feed.id,
              feed.userId || "system-cron",
              feed.source.city
            );
            return normalizedItem;
          } else {
            // Fallback normalization for scrapers without normalize method
            return {
              id: rawItem.id,
              url: rawItem.url,
              post_url: rawItem.url,
              title: rawItem.title || "Listing",
              description: detailedItem.rawText || detailedItem.rawHtml || "",
              price: rawItem.price || "",
              location: rawItem.location || feed.source.city || "",
              images: detailedItem.images || [],
              post_time_iso_scraped:
                rawItem.postTime || new Date().toISOString(),
              post_time_text_scraped: rawItem.postTime || "",
              attributes: detailedItem.attributes || [],
              jsonDataFromDetail: detailedItem.jsonData,
              scrapedSuccessfully: true,
              feedIdForProcessing: feed.id,
              userIdForProcessing: feed.userId || "system-cron",
              sourceCityNameForProcessing: feed.source.city,
            };
          }
        } catch (error) {
          logger.error(
            `[CronJob] Error processing item ${rawItem.url} for feed ${
              feed.id
            }: ${(error as Error).message}`
          );
          return null;
        }
      })
    );

    const detailResults = await Promise.allSettled(detailPromises);

    detailResults.forEach((result) => {
      if (result.status === "fulfilled" && result.value) {
        processedItems.push(result.value);
      }
    });

    if (processedItems.length > 0) {
      logger.info(
        `[CronJob] Successfully processed ${processedItems.length} new items for feed ${feed.id}. Adding to processing queue.`
      );

      // Add processed items to the queue for LLM processing and database saving
      listingProcessingQueue.add(processedItems);
      newListingsCount = processedItems.length;

      // Send email notification if user has email
      if (feed.user?.email && newListingsCount > 0) {
        try {
          await emailService.sendNewListingsNotification(
            feed.user.email,
            feed.name,
            newListingsCount,
            feed.id
          );
          logger.info(
            `[CronJob] Email notification sent to ${feed.user.email} for ${newListingsCount} new listings in feed ${feed.name}`
          );
        } catch (emailError) {
          logger.error(
            `[CronJob] Failed to send email notification to ${
              feed.user.email
            }: ${(emailError as Error).message}`
          );
        }
      }
    }

    // Update the feed snapshot with current URLs
    await feedService.updateFeedSnapshot(feed.id, latestUrls);

    await feedService.updateFeedStatus(
      feed.id,
      ScrapeStatus.IDLE,
      `Cron check completed. ${newListingsCount} new listings processed.`
    );

    await prisma.feed.update({
      where: { id: feed.id },
      data: { lastScrapedAt: new Date() },
    });

    const processingTime = (Date.now() - startTime) / 1000;
    logger.info(
      `[CronJob] Feed ${feed.id} (${feed.name}) processed successfully in ${processingTime}s. Found ${newListingsCount} new listings.`
    );

    return { newListingsCount, success: true };
  } catch (error) {
    logger.error(
      `[CronJob] Error processing feed ${feed.id} (${feed.name}): ${
        (error as Error).message
      }`,
      { stack: (error as Error).stack }
    );

    await feedService.updateFeedStatus(
      feed.id,
      ScrapeStatus.FAILED,
      `Cron check failed: ${(error as Error).message.substring(0, 100)}`
    );

    return { newListingsCount: 0, success: false };
  }
}

/**
 * Main cron job function
 */
const hourlyFeedCheckJob = new CronJob(
  HOURLY_CRON_SCHEDULE,
  async () => {
    logger.info(
      "[CronJob] Starting hourly feed check for new listings across all platforms."
    );

    if (!(await acquireLock())) {
      return;
    }

    const startTime = Date.now();
    let totalFeedsChecked = 0;
    let totalFeedsSuccessful = 0;
    let totalNewListingsFound = 0;
    let feedsWithErrors = 0;

    try {
      // Get all active feeds that are scheduled for cron processing
      const activeFeeds = await feedService.getActiveCronFeeds();

      logger.info(
        `[CronJob] Found ${activeFeeds.length} active feeds to check across all platforms.`
      );

      if (activeFeeds.length === 0) {
        logger.info(
          "[CronJob] No active feeds scheduled for cron. Exiting job."
        );
        return;
      }

      // Group feeds by source type for better logging
      const feedsBySourceType = activeFeeds.reduce((acc, feed) => {
        const currentFeed = feed as PrismaFeed & {
          source: PrismaSource;
          user: { email: string | null } | null;
        };
        const sourceType = currentFeed.source.type;
        if (!acc[sourceType]) acc[sourceType] = [];
        acc[sourceType].push(currentFeed);
        return acc;
      }, {} as Record<string, any[]>);

      logger.info(
        `[CronJob] Feeds by source type: ${Object.entries(feedsBySourceType)
          .map(([type, feeds]) => `${type}: ${feeds.length}`)
          .join(", ")}`
      );

      // Process feeds concurrently with rate limiting
      const limitFeedProcessing = pLimit(CONCURRENT_FEED_CHECKS);

      const feedProcessingPromises = activeFeeds.map((feed) =>
        limitFeedProcessing(async () => {
          const typedFeed = feed as PrismaFeed & {
            source: PrismaSource;
            user: { email: string | null } | null;
          };

          const result = await processFeedForNewListings(typedFeed);

          totalFeedsChecked++;
          if (result.success) {
            totalFeedsSuccessful++;
            totalNewListingsFound += result.newListingsCount;
          } else {
            feedsWithErrors++;
          }

          return result;
        })
      );

      // Wait for all feeds to be processed
      await Promise.all(feedProcessingPromises);

      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;

      logger.info(
        `[CronJob] Hourly feed check completed in ${duration}s. ` +
          `Stats: ${totalFeedsChecked} feeds checked, ${totalFeedsSuccessful} successful, ` +
          `${feedsWithErrors} with errors, ${totalNewListingsFound} new listings found total.`
      );

      // Log summary by source type
      for (const [sourceType, feeds] of Object.entries(feedsBySourceType)) {
        logger.info(`[CronJob] ${sourceType}: ${feeds.length} feeds processed`);
      }
    } catch (error) {
      logger.error(
        "[CronJob] Unhandled error during hourly feed check execution:",
        {
          message: (error as Error).message,
          stack: (error as Error).stack,
        }
      );
    } finally {
      releaseLock();
    }
  },
  null, // onComplete
  true, // start
  "America/New_York" // timeZone
);

logger.info("[CronJob] Hourly feed check job initialized and scheduled.");
logger.info(
  "[CronJob] Supported platforms: Craigslist, Facebook Apify, Airbnb, RedNote, Furnished Finder"
);

export { hourlyFeedCheckJob };
