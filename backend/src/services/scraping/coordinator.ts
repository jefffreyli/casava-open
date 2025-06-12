import {
  ListingSource,
  Prisma,
  Feed as PrismaFeed,
  Source as PrismaSource,
} from "@prisma/client";
import logger from "../../utils/logger.js";
import { StandardizedListing } from "../../types/listing.types.js";
import { fetchAndParseCraigslistSearchResults } from "./craigslist/html-search-parser.js";
import { scrapeCraigslistDetailPage } from "./craigslist/detail-scraper.js";
import { scrapeFacebookGroup } from "./facebook/brightdata-scraper.js";
import { batchProcessListings } from "../processing.service.js";
import { simplePLimit } from "../../utils/simplePLimit.js";
import { CL_CONCURRENT_DETAIL_FETCHES_INITIAL } from "./constants.js";
import { deduplicateImages } from "./image-utils.js";

// Main entry point for scraping and processing a source URL
export async function scrapeAndProcessSource(
  sourceUrl: string,
  feedId: string,
  userId: string,
  sourceCityName: string,
  feedSourceType: ListingSource,
  maxListingsToFetch: number
): Promise<StandardizedListing[]> {
  logger.info(
    `[ScrapingCoordinator] Starting scrape for URL: ${sourceUrl}, Type: ${feedSourceType}`
  );

  if (feedSourceType === ListingSource.craigslist) {
    const initialItems = await fetchAndParseCraigslistSearchResults(
      sourceUrl,
      feedId,
      maxListingsToFetch
    );
    if (initialItems.length === 0) return [];

    const limitDetailScraping = simplePLimit(
      CL_CONCURRENT_DETAIL_FETCHES_INITIAL
    );
    const detailPromises = initialItems.map((item) =>
      limitDetailScraping(() =>
        scrapeCraigslistDetailPage(item.post_url, feedId)
      )
    );
    const scrapedDetails = await Promise.allSettled(detailPromises);

    const itemsForLlm = initialItems.map((item, index) => {
      const detailResult = scrapedDetails[index];
      if (detailResult.status === "fulfilled") {
        const combinedImages = deduplicateImages([
          ...item.searchPageImages,
          ...detailResult.value.detailPageImages,
        ]);
        return {
          ...item,
          ...detailResult.value,
          images: combinedImages,
          scrapedSuccessfully: true,
        };
      }
      return {
        ...item,
        scrapedSuccessfully: false,
        images: deduplicateImages(item.searchPageImages),
      };
    });

    const listingsWithImages = itemsForLlm.filter(
      (l) => l.images && l.images.length > 0
    );
    return await batchProcessListings(
      listingsWithImages,
      3,
      userId,
      feedId,
      sourceCityName
    );
  }

  if (feedSourceType === ListingSource.facebook) {
    const facebookListings = await scrapeFacebookGroup(
      sourceUrl,
      feedId,
      maxListingsToFetch
    );
    return facebookListings.filter((l) => l.images && l.images.length > 0);
  }

  throw new Error(`Unsupported source type: ${feedSourceType}`);
}

export async function fetchIdentifiers(
  feed: PrismaFeed & { source: PrismaSource },
  maxItemsToCheck: number
): Promise<string[]> {
  logger.info(
    `[ScrapingCoordinator] Fetching identifiers for feed: ${feed.name}`
  );
  if (feed.source.type === ListingSource.craigslist) {
    const rawItems = await fetchAndParseCraigslistSearchResults(
      feed.url,
      feed.id,
      maxItemsToCheck
    );
    return rawItems.map((item) => item.post_url).filter(Boolean);
  }
  if (feed.source.type === ListingSource.facebook) {
    const listings = await scrapeFacebookGroup(
      feed.url,
      feed.id,
      maxItemsToCheck
    );
    return listings.map((l) => l.postUrl).filter(Boolean);
  }
  return [];
}
