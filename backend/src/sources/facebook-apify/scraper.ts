import { ApifyClient } from "apify-client";
import { Source } from "@prisma/client";
import {
  IScraper,
  RawItem,
  DetailedItem,
  StandardizedListingInput,
} from "../IScraper.js";
import { deduplicateImages } from "../../utils/image-utils.js";
import logger from "../../utils/logger.js";
import dotenv from "dotenv";

dotenv.config();

const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN;
const APIFY_ACTOR_ID = "apify/facebook-groups-scraper";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// URL normalization function to ensure consistent identifiers
function normalizeUrl(url: string): string {
  if (!url) return url;

  try {
    const urlObj = new URL(url);

    // For Facebook URLs, remove query parameters that change frequently
    if (urlObj.hostname.includes("facebook.com")) {
      // Keep only the path and remove query parameters like timestamps
      return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;
    }

    // For other URLs, just normalize the basic structure
    return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;
  } catch (e) {
    // If URL parsing fails, return the original
    return url;
  }
}

// Extract Facebook group ID from URL
function extractGroupIdFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split("/");

    // Facebook group URLs can be in formats like:
    // https://www.facebook.com/groups/874728723021553
    // https://www.facebook.com/groups/groupname
    const groupsIndex = pathParts.indexOf("groups");
    if (groupsIndex !== -1 && pathParts[groupsIndex + 1]) {
      return pathParts[groupsIndex + 1];
    }

    return url; // fallback to full URL
  } catch (e) {
    return url;
  }
}

// Parse timestamp from Facebook format
function parseTimestamp(timestamp: string): string {
  if (!timestamp) return new Date().toISOString();

  try {
    // Facebook timestamps might be in various formats
    const date = new Date(timestamp);
    return date.toISOString();
  } catch (e) {
    return new Date().toISOString();
  }
}

export class FacebookApifyScraper implements IScraper {
  private client: ApifyClient;
  private apifyDataCache: Map<string, any> = new Map(); // Cache for full Apify data

  constructor() {
    if (!APIFY_API_TOKEN) {
      throw new Error("APIFY_API_TOKEN is required for Facebook Apify scraper");
    }
    this.client = new ApifyClient({
      token: APIFY_API_TOKEN,
    });
  }

  async getLatestItems(source: Source, maxItems?: number): Promise<RawItem[]> {
    logger.info(
      `[FacebookApifyScraper] Starting Apify actor for source: ${
        source.id
      }. Max items: ${maxItems || "all"}`
    );

    try {
      // The source.url should be a Facebook group URL
      const groupUrl = source.url.trim();

      // Prepare Actor input
      const input = {
        startUrls: [
          {
            url: groupUrl,
          },
        ],
        resultsLimit: maxItems || 20,
        viewOption: "CHRONOLOGICAL", // Get newest posts first
      };

      logger.info(
        `[FacebookApifyScraper] Running Apify actor with input: ${JSON.stringify(
          input
        )}`
      );

      // Run the Actor and wait for it to finish
      const run = await this.client.actor(APIFY_ACTOR_ID).call(input);

      logger.info(
        `[FacebookApifyScraper] Actor run completed. Run ID: ${run.id}`
      );
      logger.info(
        `[FacebookApifyScraper] Dataset URL: https://console.apify.com/storage/datasets/${run.defaultDatasetId}`
      );

      // Fetch results from the run's dataset
      const { items } = await this.client
        .dataset(run.defaultDatasetId)
        .listItems();

      logger.info(
        `[FacebookApifyScraper] Retrieved ${items.length} items from dataset`
      );

      // Limit the items to the requested maxItems (default 20)
      const limitedItems = items.slice(0, maxItems || 20);
      logger.info(
        `[FacebookApifyScraper] Limited to ${limitedItems.length} items as requested`
      );

      // Clear previous cache
      this.apifyDataCache.clear();

      // Transform Apify results to RawItem format
      const rawItems: RawItem[] = limitedItems.map(
        (item: any, index: number) => {
          const postId =
            item.postId || item.id || `fb-post-${index}-${Date.now()}`;
          const normalizedId = normalizeUrl(postId);

          // Store the full Apify data in cache for later use
          this.apifyDataCache.set(normalizedId, item);

          // Extract images from post
          const images: string[] = [];
          if (item.images && Array.isArray(item.images)) {
            images.push(...item.images);
          }
          if (item.photoUrl) {
            images.push(item.photoUrl);
          }
          if (item.attachments && Array.isArray(item.attachments)) {
            item.attachments.forEach((attachment: any) => {
              if (attachment.photo_image?.uri) {
                images.push(attachment.photo_image.uri);
              }
              if (attachment.image?.uri) {
                images.push(attachment.image.uri);
              }
            });
          }

          return {
            id: normalizedId,
            url: item.postUrl || item.url || `${groupUrl}/posts/${postId}`,
            title: item.text
              ? item.text.substring(0, 100) +
                (item.text.length > 100 ? "..." : "")
              : "Facebook Post",
            price: "", // Will be extracted by LLM from text
            location: source.city || "", // Use the source city as default
            postTime: parseTimestamp(
              item.timestamp || item.createdTime || item.date
            ),
            images: images,
          };
        }
      );

      logger.info(
        `[FacebookApifyScraper] Transformed ${rawItems.length} items to RawItem format`
      );
      return rawItems;
    } catch (error) {
      logger.error(`[FacebookApifyScraper] Error in getLatestItems: ${error}`);
      throw new Error(`Failed to scrape Facebook group: ${error}`);
    }
  }

  async getItemDetails(
    rawItem: RawItem,
    feedIdForLogging: string
  ): Promise<DetailedItem> {
    logger.info(
      `[FacebookApifyScraper] Getting details for item: ${rawItem.id}`
    );

    try {
      // Get the full Apify data from cache
      const fullApifyData = this.apifyDataCache.get(rawItem.id);

      if (!fullApifyData) {
        logger.warn(
          `[FacebookApifyScraper] No cached data found for item: ${rawItem.id}`
        );
        return {
          post_url: rawItem.url,
          rawHtml: `<div>Facebook post: ${rawItem.title}</div>`,
          rawText: rawItem.title || "Facebook post",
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

      // Extract post information from the full Apify data
      const attributes: string[] = [];

      if (fullApifyData.likesCount) {
        attributes.push(`Likes: ${fullApifyData.likesCount}`);
      }

      if (fullApifyData.commentsCount) {
        attributes.push(`Comments: ${fullApifyData.commentsCount}`);
      }

      if (fullApifyData.user?.name) {
        attributes.push(`Posted by: ${fullApifyData.user.name}`);
      }

      if (fullApifyData.groupName) {
        attributes.push(`Group: ${fullApifyData.groupName}`);
      }

      // Extract comments for additional context
      let fullText = fullApifyData.text || "";
      if (fullApifyData.comments && Array.isArray(fullApifyData.comments)) {
        const commentTexts = fullApifyData.comments
          .map((comment: any) => comment.text)
          .filter((text: string) => text && text.trim())
          .slice(0, 5); // Limit to first 5 comments

        if (commentTexts.length > 0) {
          fullText += "\n\nComments:\n" + commentTexts.join("\n");
        }
      }

      return {
        post_url: rawItem.url,
        rawHtml: `<div>Facebook post: ${
          fullApifyData.text || rawItem.title
        }</div>`,
        rawText: fullText || rawItem.title || "Facebook post",
        images: rawItem.images || [],
        jsonData: {
          title: rawItem.title,
          text: fullApifyData.text,
          postId: fullApifyData.postId,
          groupName: fullApifyData.groupName,
          user: fullApifyData.user,
          likesCount: fullApifyData.likesCount,
          commentsCount: fullApifyData.commentsCount,
          comments: fullApifyData.comments,
          timestamp: fullApifyData.timestamp,
          location: rawItem.location,
          postTime: rawItem.postTime,
        },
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
        `[FacebookApifyScraper] Error getting item details for ${rawItem.id}: ${error}`
      );

      return {
        post_url: rawItem.url,
        rawHtml: `<div>Error processing Facebook post</div>`,
        rawText: "Error processing Facebook post",
        images: [],
        jsonData: {},
        scrapedSuccessfully: false,
      };
    }
  }

  async normalize(
    detailedItem: DetailedItem,
    feedId: string,
    userId: string,
    sourceCityName: string
  ): Promise<StandardizedListingInput> {
    logger.info(
      `[FacebookApifyScraper] Normalizing detailed item for feed: ${feedId}`
    );

    try {
      const jsonData = detailedItem.jsonData || {};

      // Extract attributes and features from the Facebook data
      const attributes: string[] = [];

      if (jsonData.groupName) {
        attributes.push(`Group: ${jsonData.groupName}`);
      }

      if (jsonData.user?.name) {
        attributes.push(`Posted by: ${jsonData.user.name}`);
      }

      if (jsonData.likesCount) {
        attributes.push(`Likes: ${jsonData.likesCount}`);
      }

      if (jsonData.commentsCount) {
        attributes.push(`Comments: ${jsonData.commentsCount}`);
      }

      // Deduplicate and clean images
      const cleanedImages = deduplicateImages(detailedItem.images || []);

      // Create standardized listing input
      const standardizedInput: StandardizedListingInput = {
        id: detailedItem.post_url,
        url: detailedItem.post_url,
        post_url: detailedItem.post_url,
        title: jsonData.text || detailedItem.rawText || "Facebook Post",
        description: detailedItem.rawText || "",
        price: detailedItem.extractedPrice || "",
        location: jsonData.location || sourceCityName,
        images: cleanedImages,
        post_time_iso_scraped: detailedItem.extractedPostTime,
        post_time_text_scraped: detailedItem.extractedPostTimeText,
        updated_time_text_scraped: detailedItem.extractedUpdatedTimeText,
        available_date_hint_scraped: detailedItem.extractedAvailableDateText,
        attributes,
        jsonDataFromDetail: jsonData,
        scrapedSuccessfully: detailedItem.scrapedSuccessfully,
        initialDescription: detailedItem.rawText,
        feedIdForProcessing: feedId,
        userIdForProcessing: userId,
        sourceCityNameForProcessing: sourceCityName,
      };

      logger.info(
        `[FacebookApifyScraper] Successfully normalized item for feed: ${feedId}`
      );

      return standardizedInput;
    } catch (error) {
      logger.error(
        `[FacebookApifyScraper] Error normalizing item for feed ${feedId}: ${error}`
      );

      // Return a minimal standardized input for failed items
      return {
        id: detailedItem.post_url,
        url: detailedItem.post_url,
        post_url: detailedItem.post_url,
        title: "Facebook Post",
        description: "",
        price: "",
        location: sourceCityName,
        images: [],
        attributes: [],
        jsonDataFromDetail: {},
        scrapedSuccessfully: false,
        initialDescription: "",
        feedIdForProcessing: feedId,
        userIdForProcessing: userId,
        sourceCityNameForProcessing: sourceCityName,
      };
    }
  }
}
