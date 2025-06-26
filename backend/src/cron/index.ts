// backend/src/cron/index.ts
import { CronJob } from "cron";
import { prisma } from "../utils/prisma.js";
// Ensure ListingSource from types is available if needed, or rely on Prisma's enum
import {
  ListingSource as AppListingSourceType,
  ContactMethod,
  ListingIntent,
  StandardizedListing,
} from "../types/listing.types.js";

import { getScraper } from "../sources/scraperFactory.js";
import { batchProcessListings } from "../services/processing/processing.service.js";
import { emailService } from "../services/email.service.js";
import * as feedService from "../services/feed.service.js";
import logger from "../utils/logger.js";
import {
  ScrapeStatus,
  Feed as PrismaFeed,
  Listing as PrismaListing,
  Prisma,
  Source as PrismaSource, // Import Source
  ListingSource as PrismaListingSourceEnum, // Import Prisma's enum for type safety
} from "@prisma/client";
import crypto from "crypto";
import pLimit from "p-limit";

// Add this type near the top of the file, after imports
interface FacebookPost {
  id: string;
  url: string;
  text: string;
  images: string[];
  timestamp: string;
}

const HOURLY_CRON_SCHEDULE = "0 * * * *"; // Run at the start of every hour
const MAX_NEW_LISTINGS_TO_PROCESS_PER_CRON_RUN = 10;
const CONCURRENT_FEED_CHECKS = 2;
const MAX_ITEMS_FOR_CHANGE_CHECK = 20; // Maximum number of items to check for changes in a feed
const CONCURRENT_DETAIL_FETCHES_CRON = 8; // Increased from 3 for better performance
const CONCURRENT_LLM_CALLS_CRON = 2; // Reduced to avoid hitting Gemini API rate limits
const MAX_FB_POSTS_TO_FETCH_PER_RUN = 20; // Maximum number of Facebook posts to fetch per run
// These might not be directly used here if scrapeAndProcessUrl handles its own concurrency
// const CONCURRENT_DETAIL_FETCHES_CRON = 3;
// const CONCURRENT_LLM_CALLS_CRON = 3;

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

const hourlyFeedCheckJob = new CronJob(
  HOURLY_CRON_SCHEDULE,
  async () => {
    logger.info("[CronJob] Starting hourly feed check for new listings.");

    if (!(await acquireLock())) {
      return;
    }

    const startTime = Date.now();
    let totalFeedsChecked = 0;
    let totalNewPotentialListingsIdentified = 0;
    let totalNewListingsSavedThisRun = 0; // Track listings saved in this specific cron run

    try {
      const activeFeeds = await feedService.getActiveCronFeeds(); // This now includes source
      logger.info(
        `[CronJob] Found ${activeFeeds.length} active feeds to check.`
      );

      if (activeFeeds.length === 0) {
        logger.info(
          "[CronJob] No active feeds scheduled for cron. Exiting job."
        );
        releaseLock();
        return;
      }

      const limitFeedProcessing = pLimit(CONCURRENT_FEED_CHECKS);

      const feedProcessingPromises = activeFeeds.map((feed) =>
        limitFeedProcessing(async () => {
          // Type assertion for feed with included source
          const currentFeed = feed as PrismaFeed & {
            source: PrismaSource;
            user: { email: string | null } | null;
          };
          logger.info(
            `[CronJob] Checking feed: ${currentFeed.name} (ID: ${currentFeed.id}, Type: ${currentFeed.source.type})`
          );
          let newItemsFoundAndProcessedForThisFeed = 0;
          try {
            await feedService.updateFeedStatus(
              currentFeed.id,
              ScrapeStatus.RUNNING,
              "Cron check started"
            );

            // Use the new scraper architecture to get latest items
            const scraper = getScraper(currentFeed.source);
            const latestRawItems = await scraper.getLatestItems(
              currentFeed.source,
              MAX_ITEMS_FOR_CHANGE_CHECK
            );
            const latestIdentifiers = latestRawItems.map((item) => item.url);

            if (latestIdentifiers.length === 0) {
              logger.info(
                `[CronJob] No identifiers found on the first page for feed ${currentFeed.id}. Skipping further processing for this feed.`
              );
              await feedService.updateFeedStatus(
                currentFeed.id,
                ScrapeStatus.IDLE,
                "No listings on first page during cron check."
              );
              await prisma.feed.update({
                where: { id: currentFeed.id },
                data: { lastScrapedAt: new Date() },
              });
              return;
            }

            const oldSnapshot = currentFeed.lastScrapedFirstPageSnapshot || [];
            // Normalize old snapshot URLs for consistent comparison
            const normalizedOldSnapshot = oldSnapshot.map((url) => {
              try {
                if (url.includes("craigslist.org")) {
                  const urlObj = new URL(url);
                  return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;
                }
                return url;
              } catch (e) {
                return url;
              }
            });

            const newListingUrlsToFetch: string[] = [];

            for (const identifier of latestIdentifiers) {
              // Normalize current identifier for comparison
              let normalizedIdentifier = identifier;
              try {
                if (identifier.includes("craigslist.org")) {
                  const urlObj = new URL(identifier);
                  normalizedIdentifier = `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;
                }
              } catch (e) {
                // Keep original if normalization fails
              }

              if (!normalizedOldSnapshot.includes(normalizedIdentifier)) {
                newListingUrlsToFetch.push(identifier);
              }
            }
            totalNewPotentialListingsIdentified += newListingUrlsToFetch.length;

            if (newListingUrlsToFetch.length > 0) {
              logger.info(
                `[CronJob] Feed ${currentFeed.id} (${currentFeed.name}) has ${newListingUrlsToFetch.length} new potential listings.`
              );

              const limitedUrlsToProcess = newListingUrlsToFetch.slice(
                0,
                MAX_NEW_LISTINGS_TO_PROCESS_PER_CRON_RUN
              );
              logger.info(
                `[CronJob] Will attempt to fully process up to ${limitedUrlsToProcess.length} new listings for feed ${currentFeed.id}.`
              );

              // For each new URL, call scrapeAndProcessUrl.
              // This function now handles the entire scrape -> LLM -> save pipeline internally based on source type.
              // We only need to iterate and sum up the results.

              // Since scrapeAndProcessUrl is now more comprehensive, we might not need to batch it here,
              // but rather let scrapeAndProcessUrl handle one URL (which internally calls batchProcessListings for LLM).
              // Or, for multiple *new* items for a *single* feed, we might still want to batch their LLM processing.
              // Let's refine: scrapeAndProcessUrl will handle ONE listing's entire lifecycle.
              // The CRON job will iterate through new URLs for a feed.

              // Process each new URL individually using the main scraping/processing pipeline
              // This means `scrapeAndProcessUrl` will be called for each `urlToProcess`.
              // `scrapeAndProcessUrl` handles fetching, (detail scraping if CL), LLM, and saving for that ONE URL.
              // This approach might be less efficient if `scrapeAndProcessUrl` does not batch LLM calls internally for multiple items from one feed check.
              // The current `scrapeAndProcessUrl` structure seems to process ONE sourceUrl (which can yield multiple items),
              // then batchProcessListings for THOSE items.
              // For CRON, we have multiple *individual new URLs*.
              //
              // REVISED LOGIC for CRON:
              // 1. Get list of new URLs.
              // 2. For these URLs (up to a limit), we need their details to pass to batchProcessListings.
              //    - For Craigslist, this means calling `scrapeDetailPageWithNewSession` for each new URL.
              //    - For Facebook, `scrapeFacebookGroupViaBrightData` might have already returned sufficient detail for some posts,
              //      or we might need a `scrapeFacebookPostDetailViaBrightData` if individual post pages are needed.
              //      Let's assume for now BrightData gives enough for LLM from the group scrape.
              //      The `scrapeAndProcessUrl` when called for a FB feed already maps raw posts.
              //      So, the CRON job can simply *re-trigger* `scrapeAndProcessUrl` for the *entire feed URL*
              //      and let its internal logic handle new items by comparing with existing DB listings (via skipDuplicates).
              //      This is simpler than trying to process individual new URLs here.
              //      However, `scrapeAndProcessUrl` processes ALL items from a source URL up to its limit.
              //      This might re-process already seen items if called this way.
              //
              //      A better way for CRON:
              //      a. Fetch NEW identifiers (done).
              //      b. For these NEW identifiers (URLs), obtain their raw data.
              //         - CL: call scrapeDetailPageWithNewSession for each.
              //         - FB: if the identifier is a post URL, and if BrightData's initial group scrape
              //               didn't give full data, we'd need a way to get full data for THIS post URL.
              //               If initial scrape gave full data, we'd need to cache it or re-fetch smartly.
              //               Let's assume the `latestIdentifiers` are post URLs, and we fetch details for these.
              //      c. Map these raw details to the structure for `batchProcessListings`.
              //      d. Call `batchProcessListings`.
              //      e. Save.

              // Update status to indicate detail fetching stage
              await feedService.updateFeedStatus(
                currentFeed.id,
                ScrapeStatus.RUNNING,
                `Fetching details for ${limitedUrlsToProcess.length} new listings`
              );

              // Use the new scraper architecture to process new URLs
              const rawItemsForLLMFromNewUrls: any[] = [];
              const limitDetailCron = pLimit(CONCURRENT_DETAIL_FETCHES_CRON);

              // Filter the raw items we got earlier to only include new ones
              const newRawItems = latestRawItems.filter((item) =>
                limitedUrlsToProcess.includes(item.url)
              );

              // Get detailed information for each new item
              const detailPromises = newRawItems.map((rawItem) =>
                limitDetailCron(async () => {
                  try {
                    const detail = await scraper.getItemDetails(
                      rawItem,
                      currentFeed.id
                    );
                    if (detail.scrapedSuccessfully) {
                      // Use the normalize method if available, otherwise create standardized input manually
                      if (scraper.normalize) {
                        return await scraper.normalize(
                          detail,
                          currentFeed.id,
                          currentFeed.userId || "system-cron",
                          currentFeed.source.city
                        );
                      } else {
                        // Fallback to manual normalization
                        return {
                          id: rawItem.id,
                          url: rawItem.url,
                          post_url: rawItem.url,
                          title: rawItem.title || "Fetching title...",
                          description: detail.rawText || detail.rawHtml || "",
                          price: rawItem.price || "",
                          location: rawItem.location || "",
                          images: detail.images || [],
                          attributes: detail.attributes || [],
                          post_time_iso_scraped: detail.extractedPostTime,
                          post_time_text_scraped: detail.extractedPostTimeText,
                          updated_time_text_scraped:
                            detail.extractedUpdatedTimeText,
                          available_date_hint_scraped:
                            detail.extractedAvailableDateText,
                          jsonDataFromDetail: detail.jsonData,
                          scrapedSuccessfully: true,
                          feedIdForProcessing: currentFeed.id,
                          userIdForProcessing:
                            currentFeed.userId || "system-cron",
                          sourceCityNameForProcessing: currentFeed.source.city,
                        };
                      }
                    }
                    return null;
                  } catch (error) {
                    logger.error(
                      `[CronJob] Detail fetch failed for ${rawItem.url}: ${
                        (error as Error).message
                      }`
                    );
                    return null;
                  }
                })
              );

              const results = await Promise.allSettled(detailPromises);
              results.forEach((result) => {
                if (result.status === "fulfilled" && result.value) {
                  rawItemsForLLMFromNewUrls.push(result.value);
                } else if (result.status === "rejected") {
                  logger.error(
                    `[CronJob] Detail fetch failed: ${result.reason}`
                  );
                }
              });

              if (rawItemsForLLMFromNewUrls.length > 0) {
                // Update status to indicate LLM processing stage
                await feedService.updateFeedStatus(
                  currentFeed.id,
                  ScrapeStatus.RUNNING,
                  `Processing ${rawItemsForLLMFromNewUrls.length} new items with LLM for feed ${currentFeed.id}.`
                );

                logger.info(
                  `[CronJob] Processing ${rawItemsForLLMFromNewUrls.length} new items with LLM for feed ${currentFeed.id}.`
                );
                const llmProcessedListings = await batchProcessListings(
                  rawItemsForLLMFromNewUrls,
                  CONCURRENT_LLM_CALLS_CRON, // Use cron-specific concurrency
                  currentFeed.userId || "system-cron",
                  currentFeed.id,
                  currentFeed.source.city
                );

                if (llmProcessedListings.length > 0) {
                  const listingsToSaveToDb: Prisma.ListingCreateManyInput[] =
                    [];

                  // Process ALL listings (not just those with images)
                  logger.info(
                    `[CronJob] Processing ${llmProcessedListings.length} listings for database save for feed ${currentFeed.id}.`
                  );

                  for (const standardizedListing of llmProcessedListings) {
                    if (!standardizedListing || !standardizedListing.postUrl) {
                      continue;
                    }
                    let sId =
                      standardizedListing.sourceId ||
                      standardizedListing.postUrl
                        .split("/")
                        .pop()
                        ?.replace(".html", "") ||
                      crypto
                        .createHash("md5")
                        .update(standardizedListing.postUrl)
                        .digest("hex");

                    const casava_id =
                      standardizedListing.casavaId ||
                      `${
                        currentFeed.source.type === "facebook" ||
                        currentFeed.source.type === "facebook-apify"
                          ? "fb"
                          : currentFeed.source.type === "airbnb"
                          ? "airbnb"
                          : "cl"
                      }-${currentFeed.source.city}-${sId}`;

                    let finalPostTime =
                      standardizedListing.postTime || new Date().toISOString();
                    let finalAvailableFrom =
                      standardizedListing.availableFrom || new Date();
                    let finalAvailableTo =
                      standardizedListing.availableTo ||
                      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

                    listingsToSaveToDb.push({
                      casavaId: casava_id,
                      sourceId: sId,
                      title: standardizedListing.title || "Untitled Listing",
                      description:
                        standardizedListing.description ||
                        "No description provided.",
                      price:
                        typeof standardizedListing.price === "number"
                          ? standardizedListing.price
                          : 0,
                      availableFrom: finalAvailableFrom,
                      availableTo: finalAvailableTo,
                      rooms:
                        typeof standardizedListing.rooms === "number"
                          ? standardizedListing.rooms
                          : 1,
                      bathrooms:
                        typeof standardizedListing.bathrooms === "number"
                          ? standardizedListing.bathrooms
                          : 1,
                      amenities: Array.isArray(standardizedListing.amenities)
                        ? standardizedListing.amenities
                        : [],
                      contactMethod:
                        (standardizedListing.contactMethod as ContactMethod) ||
                        ContactMethod.OTHER,
                      addressStreet:
                        standardizedListing.address?.street || "Not specified",
                      addressCity:
                        standardizedListing.address?.city ||
                        currentFeed.source.city,
                      addressState: standardizedListing.address?.state || "N/A",
                      addressPostalCode:
                        typeof standardizedListing.address?.postalCode ===
                        "number"
                          ? standardizedListing.address.postalCode
                          : 0,
                      addressCountry:
                        standardizedListing.address?.country || "USA",
                      images: Array.isArray(standardizedListing.images)
                        ? standardizedListing.images
                        : [],
                      parking: standardizedListing.parking,
                      genderPreference: standardizedListing.genderPreference,
                      postTime: finalPostTime,
                      postUrl: standardizedListing.postUrl,
                      source:
                        currentFeed.source.type === "facebook" ||
                        currentFeed.source.type === "facebook-apify"
                          ? PrismaListingSourceEnum.facebook
                          : currentFeed.source.type === "airbnb"
                          ? PrismaListingSourceEnum.airbnb
                          : PrismaListingSourceEnum.craigslist,
                      intent:
                        (standardizedListing.intent as ListingIntent) ||
                        ListingIntent.OFFERING,
                      feedId: currentFeed.id,
                      userId: currentFeed.userId || null,
                    });
                  }

                  if (listingsToSaveToDb.length > 0) {
                    // Update status to indicate saving stage
                    await feedService.updateFeedStatus(
                      currentFeed.id,
                      ScrapeStatus.RUNNING,
                      `Saving ${listingsToSaveToDb.length} processed listings to database`
                    );

                    try {
                      const creationResult = await prisma.listing.createMany({
                        data: listingsToSaveToDb,
                        skipDuplicates: true,
                      });
                      newItemsFoundAndProcessedForThisFeed =
                        creationResult.count;
                      totalNewListingsSavedThisRun +=
                        newItemsFoundAndProcessedForThisFeed;
                      logger.info(
                        `[CronJob] Saved ${newItemsFoundAndProcessedForThisFeed} new listings to DB for feed ${
                          currentFeed.id
                        } (${
                          listingsToSaveToDb.length - creationResult.count
                        } duplicates skipped).`
                      );

                      if (
                        currentFeed.user?.email &&
                        newItemsFoundAndProcessedForThisFeed > 0
                      ) {
                        const userEmail = currentFeed.user.email;
                        if (userEmail) {
                          logger.info(
                            `[CronJob] Preparing to send new listing notification to ${userEmail} for feed ${currentFeed.name}`
                          );
                          await emailService.sendNewListingsNotification(
                            userEmail,
                            currentFeed.name,
                            newItemsFoundAndProcessedForThisFeed,
                            currentFeed.id
                          );
                        }
                      }
                    } catch (dbError) {
                      logger.error(
                        `[CronJob] Database error saving listings for feed ${
                          currentFeed.id
                        }: ${(dbError as Error).message}`,
                        {
                          listingsCount: listingsToSaveToDb.length,
                          stack: (dbError as Error).stack,
                        }
                      );
                      throw dbError;
                    }
                  } else {
                    logger.info(
                      `[CronJob] No valid listings found after processing for feed ${currentFeed.id}.`
                    );
                    await feedService.updateFeedStatus(
                      currentFeed.id,
                      ScrapeStatus.IDLE,
                      "No valid listings found after processing."
                    );
                  }
                }
              }

              // Update snapshot with the latest identifiers found at the start of this check
              await feedService.updateFeedSnapshot(
                currentFeed.id,
                latestIdentifiers
              );
              await feedService.updateFeedStatus(
                currentFeed.id,
                ScrapeStatus.IDLE,
                `Cron check completed. ${newItemsFoundAndProcessedForThisFeed} new listings processed.`
              );
            } else {
              // No new URLs to fetch
              logger.info(
                `[CronJob] No new listings detected for feed ${currentFeed.id} (${currentFeed.name}) based on snapshot.`
              );
              await feedService.updateFeedStatus(
                currentFeed.id,
                ScrapeStatus.IDLE,
                "Cron check completed. No new listings found."
              );
              await prisma.feed.update({
                where: { id: currentFeed.id },
                data: { lastScrapedAt: new Date() },
              });
            }
            totalFeedsChecked++;
          } catch (error) {
            logger.error(
              `[CronJob] Error processing feed ${currentFeed.id} (${
                currentFeed.name
              }): ${(error as Error).message}`,
              { stack: (error as Error).stack }
            );
            await feedService.updateFeedStatus(
              currentFeed.id,
              ScrapeStatus.FAILED,
              `Cron check failed: ${(error as Error).message.substring(0, 100)}`
            );
          }
        })
      );

      await Promise.all(feedProcessingPromises);

      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;
      logger.info(
        `[CronJob] Hourly feed check completed in ${duration} seconds. ${totalFeedsChecked} feeds checked. ${totalNewPotentialListingsIdentified} potential new listings identified. ${totalNewListingsSavedThisRun} new listings saved in this run.`
      );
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

// hourlyFeedCheckJob.start(); // Already started if true is passed
logger.info("[CronJob] Hourly feed check job initialized and scheduled.");

export { hourlyFeedCheckJob };
