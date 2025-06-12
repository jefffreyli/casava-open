import {
  ListingSource,
  Feed as PrismaFeed,
  Source as PrismaSource,
} from "@prisma/client";
import { StandardizedListing } from "../types/listing.types.js";
import {
  scrapeAndProcessSource,
  fetchIdentifiers,
} from "./scraping/coordinator.js";

/**
 * Main entry point for scraping and processing a source URL
 */
export function scrapeAndProcessUrl(
  sourceUrl: string,
  feedId: string,
  userId: string,
  sourceRecordId: string,
  sourceCityName: string,
  feedSourceType: ListingSource,
  maxListingsToFetch: number = 15
): Promise<StandardizedListing[]> {
  return scrapeAndProcessSource(
    sourceUrl,
    feedId,
    userId,
    sourceCityName,
    feedSourceType,
    maxListingsToFetch
  );
}

/**
 * Fetches latest listing identifiers from a feed for change detection.
 * This is a thin wrapper around the scraping coordinator.
 */
export function fetchLatestListingIdentifiersFromFeed(
  feed: PrismaFeed & { source: PrismaSource },
  maxItemsToCheck: number = 25
): Promise<string[]> {
  return fetchIdentifiers(feed, maxItemsToCheck);
}
