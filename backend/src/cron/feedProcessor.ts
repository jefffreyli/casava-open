import { prisma } from "../utils/prisma.js";
import { getScraper } from "../sources/scraperFactory.js";
import { listingProcessingQueue } from "../services/processing/queue.service.js";
import { emailService } from "../services/email.service.js";
import * as feedService from "../services/feed.service.js";
import logger from "../utils/logger.js";
import {
  Feed as PrismaFeed,
  Source as PrismaSource,
} from "@prisma/client";
import pLimit from "p-limit";
import { UrlNormalizer } from "./urlNormalizer.js";
import { FeedProcessingResult } from "./metricsCollector.js";

// String constants for scrape status
const ScrapeStatus = {
  IDLE: 'IDLE',
  RUNNING: 'RUNNING', 
  FAILED: 'FAILED'
} as const;

type ScrapeStatus = typeof ScrapeStatus[keyof typeof ScrapeStatus];

export interface FeedProcessorConfig {
  maxNewListingsPerRun: number;
  maxItemsForChangeCheck: number;
  concurrentDetailFetches: number;
}

export type ExtendedFeed = PrismaFeed & {
  source: PrismaSource;
  user: { email: string | null } | null;
};

/**
 * Feed processor handles the core logic of processing individual feeds for new listings.
 * Uses the appropriate scraper for each feed.
 * Finds new listings by comparing the current snapshot with the latest items.
 * Processes new listings by getting detailed information and adding them to the processing queue.
 * Updates the snapshot and status of the feed.
 * Sends one email notification every set amount of time when new listings are found.
 */
export class FeedProcessor {
  private config: FeedProcessorConfig;

  constructor(config: FeedProcessorConfig) {
    this.config = config;
  }

  /**
   * Process a single feed for new listings
   */
  async processFeed(feed: ExtendedFeed): Promise<FeedProcessingResult> {
    const startTime = Date.now();
    let newListingsCount = 0;
    let error: string | undefined;

    try {
      logger.info(
        `[FeedProcessor] Processing feed: ${feed.name} (ID: ${feed.id}, Type: ${feed.source.type})`
      );

      await this.updateFeedStatus(
        feed.id,
        ScrapeStatus.RUNNING,
        "Fetching latest items"
      );

      // Step 1: Get latest items from source
      const latestRawItems = await this.getLatestItems(feed);
      if (latestRawItems.length === 0) {
        await this.handleNoItems(feed);
        return this.createSuccessResult(feed, 0, startTime);
      }

      // Step 2: Find new items by comparing with snapshot
      const newRawItems = await this.findNewItems(feed, latestRawItems);
      if (newRawItems.length === 0) {
        await this.handleNoNewItems(feed, latestRawItems);
        return this.createSuccessResult(feed, 0, startTime);
      }

      // Step 3: Process new items
      newListingsCount = await this.processNewItems(feed, newRawItems);

      // Step 4: Update snapshot and status
      await this.updateFeedSnapshot(feed, latestRawItems);
      await this.updateFeedStatus(
        feed.id,
        ScrapeStatus.IDLE,
        `Completed. ${newListingsCount} new listings processed.`
      );

      // Note: Email notifications are now handled by the orchestrator for consolidated sending
      return this.createSuccessResult(feed, newListingsCount, startTime);
    } catch (processingError) {
      error = (processingError as Error).message;
      logger.error(
        `[FeedProcessor] Error processing feed ${feed.id} (${feed.name}): ${error}`,
        { stack: (processingError as Error).stack }
      );

      await this.updateFeedStatus(
        feed.id,
        ScrapeStatus.FAILED,
        `Processing failed: ${error.substring(0, 100)}`
      );

      return this.createErrorResult(feed, error, startTime);
    }
  }

  private async getLatestItems(feed: ExtendedFeed) {
    const scraper = getScraper(feed.source);
    return await scraper.getLatestItems(
      feed.source,
      this.config.maxItemsForChangeCheck
    );
  }

  private async findNewItems(feed: ExtendedFeed, latestRawItems: any[]) {
    const currentUrls = latestRawItems.map((item) => item.url);
    const oldSnapshot = feed.lastScrapedFirstPageSnapshot || [];

    const newUrls = UrlNormalizer.findNewUrls(
      currentUrls,
      oldSnapshot,
      feed.source.type
    );

    // Filter raw items to only include new ones
    return latestRawItems.filter((item) =>
      newUrls.some((newUrl) =>
        UrlNormalizer.areUrlsEquivalent(item.url, newUrl, feed.source.type)
      )
    );
  }

  private async processNewItems(
    feed: ExtendedFeed,
    newRawItems: any[]
  ): Promise<number> {
    logger.info(
      `[FeedProcessor] Found ${newRawItems.length} new potential listings for feed ${feed.id} (${feed.name})`
    );

    // Limit the number of new listings to process
    const limitedNewItems = newRawItems.slice(
      0,
      this.config.maxNewListingsPerRun
    );

    await this.updateFeedStatus(
      feed.id,
      ScrapeStatus.RUNNING,
      `Processing ${limitedNewItems.length} new listings`
    );

    // Process each new item to get detailed information
    const processedItems = await this.getDetailedItems(feed, limitedNewItems);

    if (processedItems.length > 0) {
      logger.info(
        `[FeedProcessor] Successfully processed ${processedItems.length} new items for feed ${feed.id}. Adding to processing queue.`
      );

      // Add processed items to the queue for LLM processing and database saving
      listingProcessingQueue.add(processedItems);
      return processedItems.length;
    }

    return 0;
  }

  private async getDetailedItems(
    feed: ExtendedFeed,
    rawItems: any[]
  ): Promise<any[]> {
    const scraper = getScraper(feed.source);
    const processedItems: any[] = [];
    const limitDetailFetch = pLimit(this.config.concurrentDetailFetches);

    const detailPromises = rawItems.map((rawItem) =>
      limitDetailFetch(async () => {
        try {
          // Get detailed information for the item
          const detailedItem = await scraper.getItemDetails(rawItem, feed.id);

          if (!detailedItem.scrapedSuccessfully) {
            logger.warn(
              `[FeedProcessor] Failed to get details for item ${rawItem.url} in feed ${feed.id}`
            );
            return null;
          }

          // Use the scraper's normalize method if available
          if (scraper.normalize) {
            return await scraper.normalize(
              detailedItem,
              feed.id,
              feed.userId || "system-cron",
              feed.source.city
            );
          } else {
            // Fallback normalization for scrapers without normalize method
            return this.createFallbackNormalizedItem(
              rawItem,
              detailedItem,
              feed
            );
          }
        } catch (error) {
          logger.error(
            `[FeedProcessor] Error processing item ${rawItem.url} for feed ${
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

    return processedItems;
  }

  private createFallbackNormalizedItem(
    rawItem: any,
    detailedItem: any,
    feed: ExtendedFeed
  ) {
    return {
      id: rawItem.id,
      url: rawItem.url,
      post_url: rawItem.url,
      title: rawItem.title || "Listing",
      description: detailedItem.rawText || detailedItem.rawHtml || "",
      price: rawItem.price || "",
      location: rawItem.location || feed.source.city || "",
      images: detailedItem.images || [],
      post_time_iso_scraped: rawItem.postTime || new Date().toISOString(),
      post_time_text_scraped: rawItem.postTime || "",
      attributes: detailedItem.attributes || [],
      jsonDataFromDetail: detailedItem.jsonData,
      scrapedSuccessfully: true,
      feedIdForProcessing: feed.id,
      userIdForProcessing: feed.userId || "system-cron",
      sourceCityNameForProcessing: feed.source.city,
    };
  }

  private async handleNoItems(feed: ExtendedFeed) {
    logger.info(
      `[FeedProcessor] No items found for feed ${feed.id} (${feed.name}). Skipping processing.`
    );
    await this.updateFeedStatus(
      feed.id,
      ScrapeStatus.IDLE,
      "No items found during check"
    );
    await this.updateLastScrapedTime(feed.id);
  }

  private async handleNoNewItems(feed: ExtendedFeed, latestRawItems: any[]) {
    logger.info(
      `[FeedProcessor] No new listings found for feed ${feed.id} (${feed.name}) based on snapshot comparison.`
    );
    await this.updateFeedSnapshot(feed, latestRawItems);
    await this.updateFeedStatus(
      feed.id,
      ScrapeStatus.IDLE,
      "No new listings found"
    );
    await this.updateLastScrapedTime(feed.id);
  }

  private async updateFeedStatus(
    feedId: string,
    status: ScrapeStatus,
    message: string
  ) {
    await feedService.updateFeedStatus(feedId, status, message);
  }

  private async updateFeedSnapshot(feed: ExtendedFeed, rawItems: any[]) {
    const urls = rawItems.map((item) => item.url);
    await feedService.updateFeedSnapshot(feed.id, urls);
  }

  private async updateLastScrapedTime(feedId: string) {
    await prisma.feed.update({
      where: { id: feedId },
      data: { lastScrapedAt: new Date() },
    });
  }

  private createSuccessResult(
    feed: ExtendedFeed,
    newListingsCount: number,
    startTime: number
  ): FeedProcessingResult {
    const processingTime = Date.now() - startTime;
    logger.info(
      `[FeedProcessor] Feed ${feed.id} (${
        feed.name
      }) processed successfully in ${(processingTime / 1000).toFixed(
        2
      )}s. Found ${newListingsCount} new listings.`
    );

    return {
      feedId: feed.id,
      feedName: feed.name,
      sourceType: feed.source.type,
      newListingsCount,
      success: true,
      processingTimeMs: processingTime,
      userEmail: feed.user?.email || null,
    };
  }

  private createErrorResult(
    feed: ExtendedFeed,
    error: string,
    startTime: number
  ): FeedProcessingResult {
    return {
      feedId: feed.id,
      feedName: feed.name,
      sourceType: feed.source.type,
      newListingsCount: 0,
      success: false,
      processingTimeMs: Date.now() - startTime,
      error,
      userEmail: feed.user?.email || null,
    };
  }
}
