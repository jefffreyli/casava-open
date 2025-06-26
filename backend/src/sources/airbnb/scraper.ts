import { ApifyClient } from 'apify-client';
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
const APIFY_ACTOR_ID = "caprolok/airbnb-scraper";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// URL normalization function to ensure consistent identifiers
function normalizeUrl(url: string): string {
  if (!url) return url;

  try {
    const urlObj = new URL(url);

    // For Airbnb URLs, remove query parameters that change frequently
    if (urlObj.hostname.includes("airbnb.com")) {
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

// Extract location from Airbnb search keywords
function extractLocationFromKeywords(keywords: string[]): string {
  if (!keywords || keywords.length === 0) return "";
  
  // Take the first keyword which should be the location
  const location = keywords[0];
  
  // Remove common prefixes and clean up
  return location
    .replace(/^search\s+for\s+/i, "")
    .replace(/^in\s+/i, "")
    .trim();
}

// Convert price from rupees to USD
function convertPriceFromRupees(priceString: string): number {
  if (!priceString) return 0;
  
  // Extract numeric value from price string like "₹21,397 for 5 nights"
  const priceMatch = priceString.match(/₹([\d,]+)/);
  if (!priceMatch) return 0;
  
  // Remove commas and convert to number
  const rupeesAmount = parseInt(priceMatch[1].replace(/,/g, ''), 10);
  if (isNaN(rupeesAmount)) return 0;
  
  // Convert rupees to USD (approximate rate: 1 USD ≈ 83 INR)
  const usdAmount = rupeesAmount / 83;
  
  return Math.round(usdAmount);
}

export class AirbnbScraper implements IScraper {
  private client: ApifyClient;
  private apifyDataCache: Map<string, any> = new Map(); // Cache for full Apify data

  constructor() {
    if (!APIFY_API_TOKEN) {
      throw new Error("APIFY_API_TOKEN is required for Airbnb scraper");
    }
    this.client = new ApifyClient({
      token: APIFY_API_TOKEN,
    });
  }

  async getLatestItems(source: Source, maxItems?: number): Promise<RawItem[]> {
    logger.info(
      `[AirbnbScraper] Starting Apify actor for source: ${source.id}. Max items: ${maxItems || "all"}`
    );

    try {
      // Parse the source URL to extract search parameters
      // The source.url should contain search keywords in a format like "Chicago, Illinois, United States"
      const searchKeywords = [source.url.trim()];
      
      // Prepare Actor input
      const input = {
        "keywords": searchKeywords,
        "proxyConfiguration": {
          "useApifyProxy": true
        },
        "fetchDetails": true,
        "max_results": maxItems || 10, // Another alternative parameter name
        "maxReviews": 0, // We don't need reviews for basic listing data
        "includeCalendar": false, // We don't need calendar data
        "includeAmenities": true, // Include amenities for better data
        "includeHostInfo": false, // We don't need host info for basic listings
      };

      logger.info(`[AirbnbScraper] Running Apify actor with input: ${JSON.stringify(input)}`);

      // Run the Actor and wait for it to finish
      const run = await this.client.actor(APIFY_ACTOR_ID).call(input);

      logger.info(`[AirbnbScraper] Actor run completed. Run ID: ${run.id}`);
      logger.info(`[AirbnbScraper] Dataset URL: https://console.apify.com/storage/datasets/${run.defaultDatasetId}`);

      // Fetch results from the run's dataset
      const { items } = await this.client.dataset(run.defaultDatasetId).listItems();

      logger.info(`[AirbnbScraper] Retrieved ${items.length} items from dataset`);

      // Limit the items to the requested maxItems (default 10)
      const limitedItems = items.slice(0, maxItems || 10);
      logger.info(`[AirbnbScraper] Limited to ${limitedItems.length} items as requested`);

      // Clear previous cache
      this.apifyDataCache.clear();

      // Transform Apify results to RawItem format
      const rawItems: RawItem[] = limitedItems.map((item: any, index: number) => {
        const id = item.id || item.url || `airbnb-${index}-${Date.now()}`;
        const normalizedId = normalizeUrl(id);
        
        // Store the full Apify data in cache for later use
        this.apifyDataCache.set(normalizedId, item);
        
        // Convert price from rupees to USD
        const priceInUSD = convertPriceFromRupees(item.price || "");
        
        return {
          id: normalizedId,
          url: item.sharingConfigpdpLink || item.url || "",
          title: item.detailTitle || item.title || "Airbnb Listing",
          price: priceInUSD > 0 ? priceInUSD.toString() : "",
          location: item.location || extractLocationFromKeywords(searchKeywords),
          postTime: item.availableFrom || item.createdAt || new Date().toISOString(),
          images: item.images ? item.images.map((img: any) => img.url || img) : [],
        };
      });

      logger.info(`[AirbnbScraper] Transformed ${rawItems.length} items to RawItem format`);
      return rawItems;

    } catch (error) {
      logger.error(`[AirbnbScraper] Error in getLatestItems: ${error}`);
      throw new Error(`Failed to scrape Airbnb listings: ${error}`);
    }
  }

  async getItemDetails(
    rawItem: RawItem,
    feedIdForLogging: string
  ): Promise<DetailedItem> {
    logger.info(
      `[AirbnbScraper] Getting details for item: ${rawItem.id}`
    );

    try {
      // Get the full Apify data from cache
      const fullApifyData = this.apifyDataCache.get(rawItem.id);
      
      if (!fullApifyData) {
        logger.warn(`[AirbnbScraper] No cached data found for item: ${rawItem.id}`);
        return {
          post_url: rawItem.url,
          rawHtml: `<div>Airbnb listing: ${rawItem.title}</div>`,
          rawText: rawItem.title || "Airbnb listing",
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
      
      // Extract amenities and features from the full Apify data
      const attributes: string[] = [];
      
      if (fullApifyData.amenities) {
        // Split amenities string into array
        const amenitiesList = fullApifyData.amenities.split(', ');
        attributes.push(...amenitiesList);
      }
      
      if (fullApifyData.roomType) {
        attributes.push(`Room Type: ${fullApifyData.roomType}`);
      }
      
      if (fullApifyData.sharingConfigCapacity) {
        attributes.push(`Capacity: ${fullApifyData.sharingConfigCapacity} guests`);
      }
      
      if (fullApifyData.sharingConfigRating) {
        attributes.push(`Rating: ${fullApifyData.sharingConfigRating}/5`);
      }
      
      if (fullApifyData.sharingConfigreviewCount) {
        attributes.push(`Reviews: ${fullApifyData.sharingConfigreviewCount}`);
      }
      
      if (fullApifyData.isSuperhost) {
        attributes.push("Superhost");
      }
      
      return {
        post_url: rawItem.url,
        rawHtml: `<div>Airbnb listing: ${fullApifyData.detailTitle || rawItem.title}</div>`,
        rawText: fullApifyData.detailDescription || fullApifyData.detailTitle || rawItem.title || "Airbnb listing",
        images: rawItem.images || [],
        jsonData: {
          title: fullApifyData.detailTitle || rawItem.title,
          description: fullApifyData.detailDescription,
          price: rawItem.price,
          location: rawItem.location,
          postTime: rawItem.postTime,
          amenities: fullApifyData.amenities,
          roomType: fullApifyData.roomType,
          capacity: fullApifyData.sharingConfigCapacity,
          rating: fullApifyData.sharingConfigRating,
          reviewCount: fullApifyData.sharingConfigreviewCount,
          isSuperhost: fullApifyData.isSuperhost,
          hostName: fullApifyData.hostName,
          latitude: fullApifyData.latitude,
          longitude: fullApifyData.longitude,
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
        `[AirbnbScraper] Error getting item details for ${rawItem.id}: ${error}`
      );
      
      return {
        post_url: rawItem.url,
        rawHtml: `<div>Error processing Airbnb listing</div>`,
        rawText: "Error processing Airbnb listing",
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
      `[AirbnbScraper] Normalizing detailed item for feed: ${feedId}`
    );

    try {
      const jsonData = detailedItem.jsonData || {};
      
      // Extract amenities and features from the Apify data
      const attributes: string[] = [];
      
      if (jsonData.amenities) {
        attributes.push(...jsonData.amenities);
      }
      
      if (jsonData.bedrooms) {
        attributes.push(`Bedrooms: ${jsonData.bedrooms}`);
      }
      
      if (jsonData.bathrooms) {
        attributes.push(`Bathrooms: ${jsonData.bathrooms}`);
      }
      
      if (jsonData.guests) {
        attributes.push(`Guests: ${jsonData.guests}`);
      }
      
      if (jsonData.propertyType) {
        attributes.push(`Property Type: ${jsonData.propertyType}`);
      }
      
      if (jsonData.roomType) {
        attributes.push(`Room Type: ${jsonData.roomType}`);
      }

      // Deduplicate and clean images
      const cleanedImages = deduplicateImages(detailedItem.images || []);

      // Create standardized listing input
      const standardizedInput: StandardizedListingInput = {
        id: detailedItem.post_url,
        url: detailedItem.post_url,
        post_url: detailedItem.post_url,
        title: detailedItem.rawText || jsonData.title || jsonData.name || "Airbnb Listing",
        description: jsonData.description || jsonData.summary || detailedItem.rawText || "",
        price: detailedItem.extractedPrice || jsonData.price?.toString() || "",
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
        `[AirbnbScraper] Successfully normalized item for feed: ${feedId}`
      );

      return standardizedInput;

    } catch (error) {
      logger.error(
        `[AirbnbScraper] Error normalizing item for feed ${feedId}: ${error}`
      );
      
      // Return a minimal standardized input for failed items
      return {
        id: detailedItem.post_url,
        url: detailedItem.post_url,
        post_url: detailedItem.post_url,
        title: "Airbnb Listing",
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