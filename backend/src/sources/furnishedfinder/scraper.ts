import { ApifyClient } from "apify-client";
import { Source } from "@prisma/client";
import {
  IScraper,
  RawItem,
  DetailedItem,
  StandardizedListingInput,
} from "../IScraper.js";
import logger from "../../utils/logger.js";
import dotenv from "dotenv";

dotenv.config();

const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN;
const APIFY_ACTOR_ID = "POTaFB5RrTeBTFxWI"; // Furnished Finder actor

export class FurnishedFinderScraper implements IScraper {
  private client: ApifyClient;
  private apifyDataCache: Map<string, any> = new Map();

  constructor() {
    if (!APIFY_API_TOKEN) {
      throw new Error(
        "APIFY_API_TOKEN is required for Furnished Finder scraper"
      );
    }
    this.client = new ApifyClient({
      token: APIFY_API_TOKEN,
    });
  }

  async getLatestItems(source: Source, maxItems?: number): Promise<RawItem[]> {
    logger.info(
      `[FurnishedFinderScraper] Starting Apify actor for source: ${
        source.id
      }. Max items: ${maxItems || "all"}`
    );
    try {
      const input = {
        url: source.url,
        proxyConfiguration: {
          useApifyProxy: true,
          apifyProxyGroups: ["RESIDENTIAL"],
        },
        host_profile: false,
      };
      logger.info(
        `[FurnishedFinderScraper] Running Apify actor with input: ${JSON.stringify(
          input
        )}`
      );
      const run = await this.client.actor(APIFY_ACTOR_ID).call(input);
      logger.info(
        `[FurnishedFinderScraper] Actor run completed. Run ID: ${run.id}`
      );
      logger.info(
        `[FurnishedFinderScraper] Dataset URL: https://console.apify.com/storage/datasets/${run.defaultDatasetId}`
      );
      const { items } = await this.client
        .dataset(run.defaultDatasetId)
        .listItems();
      logger.info(
        `[FurnishedFinderScraper] Retrieved ${items.length} items from dataset`
      );
      const limitedItems = items.slice(0, maxItems || 10);
      this.apifyDataCache.clear();
      const rawItems: RawItem[] = limitedItems.map(
        (item: any, index: number) => {
          const id =
            item.id || item.url || `furnishedfinder-${index}-${Date.now()}`;
          const fallbackUrl =
            item.url ||
            (item.id
              ? `https://www.furnishedfinder.com/listing/${item.id}`
              : `https://www.furnishedfinder.com/listing/furnishedfinder-${index}-${Date.now()}`);
          const url = item.url && item.url.length > 0 ? item.url : fallbackUrl;
          this.apifyDataCache.set(id, item);
          return {
            id,
            url,
            title: item.title || item.address || "Furnished Finder Listing",
            price: item.price || "",
            location: item.location || item.address || "",
            postTime: item.postedDate || new Date().toISOString(),
            images: item.images || [],
          };
        }
      );
      logger.info(
        `[FurnishedFinderScraper] Transformed ${rawItems.length} items to RawItem format`
      );
      return rawItems;
    } catch (error) {
      logger.error(
        `[FurnishedFinderScraper] Error in getLatestItems: ${error}`
      );
      throw new Error(`Failed to scrape Furnished Finder listings: ${error}`);
    }
  }

  async getItemDetails(
    rawItem: RawItem,
    feedIdForLogging: string
  ): Promise<DetailedItem> {
    logger.info(
      `[FurnishedFinderScraper] Getting details for item: ${rawItem.id}`
    );
    try {
      const fullApifyData = this.apifyDataCache.get(rawItem.id);
      const fallbackUrl =
        rawItem.url && rawItem.url.length > 0
          ? rawItem.url
          : `https://www.furnishedfinder.com/listing/${rawItem.id}`;
      if (!fullApifyData) {
        logger.warn(
          `[FurnishedFinderScraper] No cached data found for item: ${rawItem.id}`
        );
        return {
          post_url: fallbackUrl,
          rawHtml: `<div>Furnished Finder listing: ${rawItem.title}</div>`,
          rawText: rawItem.title || "Furnished Finder listing",
          images: rawItem.images || [],
          jsonData: {
            title: rawItem.title,
            price: rawItem.price,
            location: rawItem.location,
            postTime: rawItem.postTime,
          },
          attributes: [],
          scrapedSuccessfully: true,
          extractedPostTime: rawItem.postTime,
          extractedPostTimeText: rawItem.postTime
            ? `posted: ${rawItem.postTime}`
            : undefined,
          extractedPrice: rawItem.price,
        };
      }
      const attributes: string[] = [];
      if (fullApifyData.amenities) {
        attributes.push(
          ...(Array.isArray(fullApifyData.amenities)
            ? fullApifyData.amenities
            : [fullApifyData.amenities])
        );
      }
      return {
        post_url: fallbackUrl,
        rawHtml: `<div>Furnished Finder listing: ${rawItem.title}</div>`,
        rawText:
          fullApifyData.description ||
          rawItem.title ||
          "Furnished Finder listing",
        images: fullApifyData.images || rawItem.images || [],
        jsonData: fullApifyData,
        attributes,
        scrapedSuccessfully: true,
        extractedPostTime: rawItem.postTime,
        extractedPostTimeText: rawItem.postTime
          ? `posted: ${rawItem.postTime}`
          : undefined,
        extractedPrice: rawItem.price,
      };
    } catch (error) {
      logger.error(
        `[FurnishedFinderScraper] Error in getItemDetails: ${error}`
      );
      throw new Error(
        `Failed to get details for Furnished Finder listing: ${error}`
      );
    }
  }
}
