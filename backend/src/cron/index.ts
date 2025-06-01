import { CronJob } from "cron";
import { prisma } from "../utils/prisma.js";
import {
  ListingSource,
  ListingIntent,
  ContactMethod,
} from "../types/listing.types.js";
import {
  fetchLatestListingIdentifiersFromFeed,
  scrapeDetailPageWithNewSession,
} from "../services/scraping.service.js";
import { batchProcessListings } from "../services/processing.service.js";
import { emailService } from "../services/email.service.js";
import * as feedService from "../services/feed.service.js";
import logger from "../utils/logger.js";
import {
  ScrapeStatus,
  Feed as PrismaFeed,
  Listing as PrismaListing,
  Prisma,
} from "@prisma/client";
import crypto from "crypto";
import { simplePLimit } from "../utils/simplePLimit.js";

const HOURLY_CRON_SCHEDULE = "0 * * * *"; // Run at the start of every hour
const MAX_NEW_LISTINGS_TO_PROCESS_PER_CRON_RUN = 10; // Limit how many new listings to fully process
const CONCURRENT_FEED_CHECKS = 2; // How many feeds to check in parallel
const CONCURRENT_DETAIL_FETCHES_CRON = 3; // Concurrency for fetching details of new listings
const CONCURRENT_LLM_CALLS_CRON = 3; // Concurrency for LLM processing of new listings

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
    let totalNewListingsSaved = 0;

    try {
      const activeFeeds = await feedService.getActiveCronFeeds();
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

      const limitFeedProcessing = simplePLimit(CONCURRENT_FEED_CHECKS);

      const feedProcessingPromises = activeFeeds.map((feed) =>
        limitFeedProcessing(async () => {
          logger.info(`[CronJob] Checking feed: ${feed.name} (ID: ${feed.id})`);
          let newItemsProcessedForThisFeed = 0;
          try {
            await feedService.updateFeedStatus(
              feed.id,
              ScrapeStatus.RUNNING,
              "Cron check started"
            );

            const latestIdentifiers =
              await fetchLatestListingIdentifiersFromFeed(feed);

            if (latestIdentifiers.length === 0) {
              logger.info(
                `[CronJob] No identifiers found on the first page for feed ${feed.id}. Skipping further processing for this feed.`
              );
              await feedService.updateFeedStatus(
                feed.id,
                ScrapeStatus.IDLE,
                "No listings on first page during cron check."
              );
              // Update lastScrapedAt even if no listings found on the page
              await prisma.feed.update({
                where: { id: feed.id },
                data: { lastScrapedAt: new Date() },
              });
              return;
            }

            const oldSnapshot = feed.lastScrapedFirstPageSnapshot || [];
            const newListingUrlsToFetch: string[] = [];

            for (const identifier of latestIdentifiers) {
              if (!oldSnapshot.includes(identifier)) {
                newListingUrlsToFetch.push(identifier);
              }
            }
            totalNewPotentialListingsIdentified += newListingUrlsToFetch.length;

            if (newListingUrlsToFetch.length > 0) {
              logger.info(
                `[CronJob] Feed ${feed.id} (${feed.name}) has ${newListingUrlsToFetch.length} new potential listings.`
              );

              const limitedUrlsToProcess = newListingUrlsToFetch.slice(
                0,
                MAX_NEW_LISTINGS_TO_PROCESS_PER_CRON_RUN
              );
              logger.info(
                `[CronJob] Will attempt to fetch details for up to ${limitedUrlsToProcess.length} new listings for feed ${feed.id}.`
              );

              // 1. Fetch details for new URLs
              const limitDetailFetching = simplePLimit(
                CONCURRENT_DETAIL_FETCHES_CRON
              );
              const detailScrapingResults = await Promise.allSettled(
                limitedUrlsToProcess.map((url) =>
                  limitDetailFetching(() =>
                    scrapeDetailPageWithNewSession(
                      {
                        post_url: url,
                        title: "Title to be extracted by detail scrape",
                      }, // Title is less critical here as LLM will generate one
                      feed.id
                    )
                  )
                )
              );

              const successfullyScrapedRawItems: any[] = [];
              detailScrapingResults.forEach((result, index) => {
                const url = limitedUrlsToProcess[index];
                if (
                  result.status === "fulfilled" &&
                  result.value.scrapedSuccessfully
                ) {
                  const detailData = result.value;
                  successfullyScrapedRawItems.push({
                    id: url, // Use URL as unique identifier for this raw item stage
                    post_url: url,
                    title:
                      detailData.jsonDataFromDetail?.name ||
                      detailData.jsonDataFromDetail?.headline ||
                      "Title from Detail Scrape",
                    description:
                      detailData.rawHtmlDescription ||
                      detailData.rawTextDescription ||
                      "",
                    priceStr: detailData.jsonDataFromDetail?.offers?.price
                      ? String(detailData.jsonDataFromDetail.offers.price)
                      : "",
                    locationText:
                      detailData.jsonDataFromDetail?.jobLocation?.address
                        ?.addressLocality ||
                      detailData.jsonDataFromDetail?.address?.addressLocality ||
                      "",
                    images: detailData.detailPageImages || [],
                    post_time_iso_scraped: detailData.extractedPostTime,
                    post_time_text_scraped: detailData.extractedPostTimeText,
                    updated_time_text_scraped:
                      detailData.extractedUpdatedTimeText,
                    available_date_hint_scraped:
                      detailData.extractedAvailableDateText,
                    jsonDataFromDetail: detailData.jsonDataFromDetail,
                    scrapedSuccessfully: true,
                    feedIdForProcessing: feed.id,
                    userIdForProcessing: feed.userId,
                    sourceCityNameForProcessing: feed.source.city,
                  });
                } else if (result.status === "rejected") {
                  logger.error(
                    `[CronJob] Failed to scrape detail page ${url} for feed ${feed.id}: ${result.reason}`
                  );
                } else {
                  logger.warn(
                    `[CronJob] Detail page scrape for ${url} (feed ${feed.id}) did not succeed as expected. Status: ${result.status}`
                  );
                }
              });

              if (successfullyScrapedRawItems.length > 0) {
                logger.info(
                  `[CronJob] Successfully scraped details for ${successfullyScrapedRawItems.length} new listings for feed ${feed.id}. Proceeding to LLM processing.`
                );

                const processedNewListingsLLM = await batchProcessListings(
                  successfullyScrapedRawItems,
                  CONCURRENT_LLM_CALLS_CRON,
                  feed.userId,
                  feed.id,
                  feed.source.city
                );

                if (processedNewListingsLLM.length > 0) {
                  const listingsToSaveToDb: Prisma.ListingCreateManyInput[] =
                    [];
                  for (const standardizedListing of processedNewListingsLLM) {
                    if (!standardizedListing || !standardizedListing.postUrl) {
                      logger.warn(
                        `[CronJob] Skipping invalid listing from LLM (feed ${
                          feed.id
                        }): ${JSON.stringify(standardizedListing)}`
                      );
                      continue;
                    }
                    const pid =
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
                      `cl-${feed.source.city}-${pid}`;

                    let finalPostTime = standardizedListing.postTime;
                    if (
                      !finalPostTime ||
                      isNaN(new Date(finalPostTime).getTime())
                    )
                      finalPostTime = new Date().toISOString();

                    let finalAvailableFrom = standardizedListing.availableFrom;
                    if (
                      !finalAvailableFrom ||
                      isNaN(new Date(finalAvailableFrom).getTime())
                    )
                      finalAvailableFrom = new Date();
                    else if (typeof finalAvailableFrom === "string")
                      finalAvailableFrom = new Date(finalAvailableFrom);

                    let finalAvailableTo = standardizedListing.availableTo;
                    if (
                      !finalAvailableTo ||
                      isNaN(new Date(finalAvailableTo).getTime())
                    )
                      finalAvailableTo = new Date(
                        Date.now() + 30 * 24 * 60 * 60 * 1000
                      );
                    else if (typeof finalAvailableTo === "string")
                      finalAvailableTo = new Date(finalAvailableTo);

                    listingsToSaveToDb.push({
                      casavaId: casava_id,
                      sourceId: standardizedListing.sourceId || pid,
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
                          : 1, // Prisma schema uses Float
                      amenities: standardizedListing.amenities || [],
                      contactMethod:
                        (standardizedListing.contactMethod as ContactMethod) ||
                        ContactMethod.OTHER,
                      addressStreet:
                        standardizedListing.address?.street || "Not specified",
                      addressCity:
                        standardizedListing.address?.city || feed.source.city,
                      addressState: standardizedListing.address?.state || "N/A",
                      addressPostalCode:
                        typeof standardizedListing.address?.postalCode ===
                        "number"
                          ? standardizedListing.address.postalCode
                          : parseInt(
                              String(standardizedListing.address?.postalCode) ||
                                "0",
                              10
                            ) || 0,
                      addressCountry:
                        standardizedListing.address?.country || "USA",
                      images: standardizedListing.images || [],
                      parking: standardizedListing.parking || false,
                      genderPreference:
                        standardizedListing.genderPreference || "N/A",
                      postTime: finalPostTime,
                      postUrl: standardizedListing.postUrl,
                      source:
                        (feed.source.type as ListingSource) ||
                        ListingSource.CRAIGSLIST, // Get source from feed's source
                      intent:
                        (standardizedListing.intent as ListingIntent) ||
                        ListingIntent.OFFERING,
                      feedId: feed.id,
                      userId: feed.userId,
                    });
                  }

                  if (listingsToSaveToDb.length > 0) {
                    const creationResult = await prisma.listing.createMany({
                      data: listingsToSaveToDb,
                      skipDuplicates: true,
                    });
                    newItemsProcessedForThisFeed = creationResult.count;
                    totalNewListingsSaved += newItemsProcessedForThisFeed;
                    logger.info(
                      `[CronJob] Saved ${newItemsProcessedForThisFeed} new listings to DB for feed ${feed.id}.`
                    );

                    if (feed.user?.email && newItemsProcessedForThisFeed > 0) {
                      await emailService.sendNewListingsNotification(
                        feed.user.email,
                        feed.name,
                        newItemsProcessedForThisFeed,
                        feed.id
                      );
                    }
                  }
                } else {
                  logger.info(
                    `[CronJob] LLM processing yielded no valid listings for feed ${feed.id} from new items.`
                  );
                }
              } else {
                logger.info(
                  `[CronJob] No new listings could be successfully detail-scraped for feed ${feed.id}.`
                );
              }
              // Update snapshot regardless of processing success to reflect latest check
              await feedService.updateFeedSnapshot(feed.id, latestIdentifiers);
              await feedService.updateFeedStatus(
                feed.id,
                ScrapeStatus.IDLE,
                `Cron check completed. ${newItemsProcessedForThisFeed} new listings processed and saved.`
              );
            } else {
              // No new URLs to fetch
              logger.info(
                `[CronJob] No new listings detected for feed ${feed.id} (${feed.name}) based on snapshot.`
              );
              await feedService.updateFeedStatus(
                feed.id,
                ScrapeStatus.IDLE,
                "Cron check completed. No new listings found."
              );
              await prisma.feed.update({
                where: { id: feed.id },
                data: { lastScrapedAt: new Date() },
              });
            }
            totalFeedsChecked++;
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
          }
        })
      );

      await Promise.all(feedProcessingPromises);

      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;
      logger.info(
        `[CronJob] Hourly feed check completed in ${duration} seconds. ${totalFeedsChecked} feeds checked. ${totalNewPotentialListingsIdentified} potential new listings identified. ${totalNewListingsSaved} new listings saved.`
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

hourlyFeedCheckJob.start();

logger.info("[CronJob] Hourly feed check job initialized and scheduled.");

export { hourlyFeedCheckJob };
