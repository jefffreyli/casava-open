import logger from "../utils/logger.js";

export interface FeedProcessingResult {
  feedId: string;
  feedName: string;
  sourceType: string;
  newListingsCount: number;
  success: boolean;
  processingTimeMs: number;
  error?: string;
  userEmail?: string | null;
}

export interface CronJobMetrics {
  startTime: number;
  endTime?: number;
  totalFeedsChecked: number;
  totalFeedsSuccessful: number;
  totalNewListingsFound: number;
  feedsWithErrors: number;
  feedResults: FeedProcessingResult[];
  feedsBySourceType: Record<string, number>;
}

/**
 * Metrics collector for tracking cron job performance and statistics
 */
export class MetricsCollector {
  private metrics: CronJobMetrics;

  constructor() {
    this.metrics = this.initializeMetrics();
  }

  private initializeMetrics(): CronJobMetrics {
    return {
      startTime: Date.now(),
      totalFeedsChecked: 0,
      totalFeedsSuccessful: 0,
      totalNewListingsFound: 0,
      feedsWithErrors: 0,
      feedResults: [],
      feedsBySourceType: {},
    };
  }

  /**
   * Record the result of processing a single feed
   */
  recordFeedResult(result: FeedProcessingResult): void {
    this.metrics.feedResults.push(result);
    this.metrics.totalFeedsChecked++;

    if (result.success) {
      this.metrics.totalFeedsSuccessful++;
      this.metrics.totalNewListingsFound += result.newListingsCount;
    } else {
      this.metrics.feedsWithErrors++;
    }

    // Track by source type
    this.metrics.feedsBySourceType[result.sourceType] =
      (this.metrics.feedsBySourceType[result.sourceType] || 0) + 1;
  }

  /**
   * Mark the cron job as completed and calculate final metrics
   */
  markCompleted(): void {
    this.metrics.endTime = Date.now();
  }

  /**
   * Get the current metrics
   */
  getMetrics(): CronJobMetrics {
    return { ...this.metrics };
  }

  /**
   * Get the total duration in seconds
   */
  getDurationSeconds(): number {
    const endTime = this.metrics.endTime || Date.now();
    return (endTime - this.metrics.startTime) / 1000;
  }

  /**
   * Log a comprehensive summary of the cron job execution
   */
  logSummary(): void {
    const duration = this.getDurationSeconds();

    logger.info(
      `[CronJob] Hourly feed check completed in ${duration}s. ` +
        `Stats: ${this.metrics.totalFeedsChecked} feeds checked, ` +
        `${this.metrics.totalFeedsSuccessful} successful, ` +
        `${this.metrics.feedsWithErrors} with errors, ` +
        `${this.metrics.totalNewListingsFound} new listings found total.`
    );

    // Log summary by source type
    for (const [sourceType, count] of Object.entries(
      this.metrics.feedsBySourceType
    )) {
      logger.info(`[CronJob] ${sourceType}: ${count} feeds processed`);
    }

    // Log any errors
    const errorFeeds = this.metrics.feedResults.filter(
      (result) => !result.success
    );
    if (errorFeeds.length > 0) {
      logger.warn(`[CronJob] Feeds with errors:`);
      errorFeeds.forEach((feed) => {
        logger.warn(`  - ${feed.feedName} (${feed.sourceType}): ${feed.error}`);
      });
    }

    // Log performance insights
    const averageProcessingTime =
      this.metrics.feedResults.length > 0
        ? this.metrics.feedResults.reduce(
            (sum, result) => sum + result.processingTimeMs,
            0
          ) / this.metrics.feedResults.length
        : 0;

    logger.info(
      `[CronJob] Average feed processing time: ${(
        averageProcessingTime / 1000
      ).toFixed(2)}s`
    );

    const slowestFeed = this.metrics.feedResults.reduce(
      (slowest, current) =>
        current.processingTimeMs > slowest.processingTimeMs ? current : slowest,
      { processingTimeMs: 0, feedName: "none", sourceType: "none" }
    );

    if (slowestFeed.processingTimeMs > 0) {
      logger.info(
        `[CronJob] Slowest feed: ${slowestFeed.feedName} (${slowestFeed.sourceType}) - ` +
          `${(slowestFeed.processingTimeMs / 1000).toFixed(2)}s`
      );
    }
  }

  /**
   * Get metrics formatted for external monitoring systems
   */
  getMetricsForMonitoring(): Record<string, number> {
    return {
      duration_seconds: this.getDurationSeconds(),
      feeds_checked: this.metrics.totalFeedsChecked,
      feeds_successful: this.metrics.totalFeedsSuccessful,
      feeds_with_errors: this.metrics.feedsWithErrors,
      new_listings_found: this.metrics.totalNewListingsFound,
      success_rate:
        this.metrics.totalFeedsChecked > 0
          ? this.metrics.totalFeedsSuccessful / this.metrics.totalFeedsChecked
          : 0,
      ...this.metrics.feedsBySourceType,
    };
  }

  /**
   * Reset metrics for a new run
   */
  reset(): void {
    this.metrics = this.initializeMetrics();
  }
}
