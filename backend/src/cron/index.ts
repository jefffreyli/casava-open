// backend/src/cron/index.ts
import { CronJob } from "cron";
import * as feedService from "../services/feed.service.js";
import logger from "../utils/logger.js";
import { Feed as PrismaFeed, Source as PrismaSource } from "@prisma/client";
import pLimit from "p-limit";
import { sendConsolidatedEmailNotifications } from "./sendEmailToUsers.js";

// Import modular components
import { lockManager } from "./lockManager.js";
import { MetricsCollector } from "./metricsCollector.js";
import {
  FeedProcessor,
  FeedProcessorConfig,
  ExtendedFeed,
} from "./feedProcessor.js";

// Configuration constants
const CRON_CONFIG = {
  // Schedule configuration
  SCHEDULE: "*/60 * * * *", // Run every 60 minutes for testing
  TIMEZONE: "America/New_York",

  // Processing limits
  MAX_NEW_LISTINGS_PER_RUN: 15,
  MAX_ITEMS_FOR_CHANGE_CHECK: 25,

  // Concurrency limits
  CONCURRENT_FEED_CHECKS: 3,
  CONCURRENT_DETAIL_FETCHES: 10,
} as const;

/**
 * Cron job orchestrator - handles the high-level flow of the hourly feed check
 */
class CronJobOrchestrator {
  private feedProcessor: FeedProcessor;
  private metricsCollector: MetricsCollector;

  constructor() {
    // Configure the feed processor
    const processorConfig: FeedProcessorConfig = {
      maxNewListingsPerRun: CRON_CONFIG.MAX_NEW_LISTINGS_PER_RUN,
      maxItemsForChangeCheck: CRON_CONFIG.MAX_ITEMS_FOR_CHANGE_CHECK,
      concurrentDetailFetches: CRON_CONFIG.CONCURRENT_DETAIL_FETCHES,
    };

    this.feedProcessor = new FeedProcessor(processorConfig);
    this.metricsCollector = new MetricsCollector();
  }

  /**
   * Main execution method for the cron job
   */
  async execute(): Promise<void> {
    logger.info(
      "[CronJob] Starting hourly feed check for new listings across all platforms."
    );

    // Try to acquire lock to prevent overlapping executions
    if (!(await lockManager.acquireLock())) {
      return;
    }

    // Reset metrics for this run
    this.metricsCollector.reset();

    try {
      // Get all active feeds that are scheduled for cron processing
      const activeFeeds = await this.getActiveFeeds();

      if (activeFeeds.length === 0) {
        logger.info(
          "[CronJob] No active feeds scheduled for cron. Exiting job."
        );
        return;
      }

      // Log feed distribution by platform
      this.logFeedDistribution(activeFeeds);

      // Process all feeds concurrently with rate limiting
      const feedResults = await this.processAllFeeds(activeFeeds);

      // Send consolidated email notifications to users
      await sendConsolidatedEmailNotifications(feedResults);

      // Log comprehensive summary
      this.metricsCollector.markCompleted();
      this.metricsCollector.logSummary();
    } catch (error) {
      logger.error(
        "[CronJob] Unhandled error during hourly feed check execution:",
        {
          message: (error as Error).message,
          stack: (error as Error).stack,
        }
      );
    } finally {
      lockManager.releaseLock();
    }
  }

  /**
   * Get all active feeds from the database
   */
  private async getActiveFeeds(): Promise<ExtendedFeed[]> {
    const activeFeeds = await feedService.getActiveCronFeeds();
    logger.info(
      `[CronJob] Found ${activeFeeds.length} active feeds to check across all platforms.`
    );

    return activeFeeds as ExtendedFeed[];
  }

  /**
   * Log the distribution of feeds by source type
   */
  private logFeedDistribution(feeds: ExtendedFeed[]): void {
    const feedsBySourceType = feeds.reduce((acc, feed) => {
      const sourceType = feed.source.type;
      acc[sourceType] = (acc[sourceType] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    logger.info(
      `[CronJob] Feeds by source type: ${Object.entries(feedsBySourceType)
        .map(([type, count]) => `${type}: ${count}`)
        .join(", ")}`
    );
  }

  /**
   * Process all feeds concurrently with rate limiting
   */
  private async processAllFeeds(
    feeds: ExtendedFeed[]
  ): Promise<import("./metricsCollector.js").FeedProcessingResult[]> {
    const limitFeedProcessing = pLimit(CRON_CONFIG.CONCURRENT_FEED_CHECKS);
    const results: import("./metricsCollector.js").FeedProcessingResult[] = [];

    const feedProcessingPromises = feeds.map((feed) =>
      limitFeedProcessing(async () => {
        const result = await this.feedProcessor.processFeed(feed);
        this.metricsCollector.recordFeedResult(result);
        results.push(result);
        return result;
      })
    );

    // Wait for all feeds to be processed
    await Promise.all(feedProcessingPromises);
    return results;
  }

  /**
   * Get metrics for external monitoring (useful for health checks, alerting, etc.)
   */
  getMetricsForMonitoring(): Record<string, number> {
    return this.metricsCollector.getMetricsForMonitoring();
  }
}

// Create the orchestrator instance
const cronOrchestrator = new CronJobOrchestrator();

/**
 * Main cron job definition
 */
const hourlyFeedCheckJob = new CronJob(
  CRON_CONFIG.SCHEDULE,
  async () => {
    await cronOrchestrator.execute();
  },
  null, // onComplete
  false, // don't start immediately - let server fully initialize first
  CRON_CONFIG.TIMEZONE
);

// Log initialization
logger.info("[CronJob] Hourly feed check job initialized and scheduled.");
logger.info(
  `[CronJob] Schedule: ${CRON_CONFIG.SCHEDULE} (${CRON_CONFIG.TIMEZONE})`
);
logger.info(
  "[CronJob] Supported platforms: Craigslist, Facebook Apify, Airbnb, RedNote, Furnished Finder"
);
logger.info("[CronJob] Email notifications: Consolidated per user");

// Export for external access (testing, manual triggers, etc.)
export { hourlyFeedCheckJob, cronOrchestrator, CRON_CONFIG };
