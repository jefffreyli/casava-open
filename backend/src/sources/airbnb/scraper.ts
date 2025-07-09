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
const APIFY_ACTOR_ID = "tri_angle/airbnb-scraper";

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
      `[AirbnbScraper] Starting Apify actor for source: ${source.id}. Max items: ${maxItems || "10"}`
    );

    try {
      // Parse the source URL to extract search parameters
      // The source.url should contain search keywords in a format like "Chicago, Illinois, United States"
      const searchKeywords = [source.url.trim()];
      
      // Prepare Actor input
      const input = {
        "currency": "USD",
        "locale": "en-US",
        "startUrls": [
          {
            "url": `https://www.airbnb.com/s/${source.url.trim()}/homes?refinement_paths%5B%5D=%2Fhomes&query=${source.url.trim()}&flexible_trip_lengths%5B%5D=one_week&date_picker_type=monthly_stay&monthly_length=1&search_mode=regular_search&price_filter_input_type=1&channel=EXPLORE&source=structured_search_input_header&search_type=unknown`,
            "method": "GET"
          }
        ]
      };

      logger.info(`[AirbnbScraper] Running Apify actor with input: ${JSON.stringify(input)}`);

      // Run the Actor and wait for it to finish
      const run = await this.client.actor(APIFY_ACTOR_ID).call(input, { maxItems: maxItems || 10 });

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
        
        // Extract price from Airbnb data structure
        let extractedPrice = "";
        if (item.price?.price) {
          extractedPrice = `${item.price.price}/night`;
        } else if (item.price?.label) {
          extractedPrice = item.price.label;
        }
        
        return {
          id: normalizedId,
          url: item.url || "",
          title: item.title || "Airbnb Listing",
          price: item.price?.price,
          location: extractLocationFromKeywords(searchKeywords),
          postTime: new Date().toISOString(),
          images: item.thumbnail ? [item.thumbnail] : [], // Use thumbnail field from actual data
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
      
      // Extract attributes from the actual Apify data structure
      const attributes: string[] = [];
      
      // Extract rating information
      if (fullApifyData.rating) {
        if (fullApifyData.rating.guestSatisfaction) {
          attributes.push(`Guest Satisfaction: ${fullApifyData.rating.guestSatisfaction}/5`);
        }
        if (fullApifyData.rating.reviewsCount) {
          attributes.push(`Reviews: ${fullApifyData.rating.reviewsCount}`);
        }
        if (fullApifyData.rating.cleanliness) {
          attributes.push(`Cleanliness: ${fullApifyData.rating.cleanliness}/5`);
        }
        if (fullApifyData.rating.location) {
          attributes.push(`Location Rating: ${fullApifyData.rating.location}/5`);
        }
        if (fullApifyData.rating.value) {
          attributes.push(`Value Rating: ${fullApifyData.rating.value}/5`);
        }
      }
      
      // Extract coordinates
      if (fullApifyData.coordinates) {
        attributes.push(`Coordinates: ${fullApifyData.coordinates.latitude}, ${fullApifyData.coordinates.longitude}`);
      }
      
      // Extract price breakdown information  
      if (fullApifyData.price && fullApifyData.price.breakDown) {
        if (fullApifyData.price.breakDown.basePrice) {
          attributes.push(`Base Price: ${fullApifyData.price.breakDown.basePrice.price}`);
        }
        if (fullApifyData.price.breakDown.cleaningFee) {
          attributes.push(`Cleaning Fee: ${fullApifyData.price.breakDown.cleaningFee.price}`);
        }
        if (fullApifyData.price.breakDown.serviceFee) {
          attributes.push(`Service Fee: ${fullApifyData.price.breakDown.serviceFee.price}`);
        }
      }
      
      return {
        post_url: rawItem.url,
        rawHtml: `<div>Airbnb listing: ${fullApifyData.title || rawItem.title}</div>`,
        rawText: fullApifyData.description || fullApifyData.title || rawItem.title || "Airbnb listing",
        images: rawItem.images || [],
        jsonData: {
          title: fullApifyData.title || rawItem.title,
          description: fullApifyData.description,
          price: rawItem.price,
          location: rawItem.location,
          postTime: rawItem.postTime,
          rating: fullApifyData.rating,
          coordinates: fullApifyData.coordinates,
          priceBreakdown: fullApifyData.price?.breakDown,
          thumbnail: fullApifyData.thumbnail,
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
      
      // Extract attributes from the actual Apify data structure
      const attributes: string[] = [];
      
      // Add rating information as attributes
      if (jsonData.rating) {
        if (jsonData.rating.guestSatisfaction) {
          attributes.push(`Guest Satisfaction: ${jsonData.rating.guestSatisfaction}/5`);
        }
        if (jsonData.rating.reviewsCount) {
          attributes.push(`Reviews: ${jsonData.rating.reviewsCount}`);
        }
        if (jsonData.rating.cleanliness) {
          attributes.push(`Cleanliness: ${jsonData.rating.cleanliness}/5`);
        }
        if (jsonData.rating.location) {
          attributes.push(`Location Rating: ${jsonData.rating.location}/5`);
        }
        if (jsonData.rating.value) {
          attributes.push(`Value Rating: ${jsonData.rating.value}/5`);
        }
      }
      
      // Add coordinate information
      if (jsonData.coordinates) {
        attributes.push(`Coordinates: ${jsonData.coordinates.latitude}, ${jsonData.coordinates.longitude}`);
      }
      
      // Add price breakdown information
      if (jsonData.priceBreakdown) {
        if (jsonData.priceBreakdown.basePrice) {
          attributes.push(`Base Price: ${jsonData.priceBreakdown.basePrice.price}`);
        }
        if (jsonData.priceBreakdown.cleaningFee) {
          attributes.push(`Cleaning Fee: ${jsonData.priceBreakdown.cleaningFee.price}`);
        }
        if (jsonData.priceBreakdown.serviceFee) {
          attributes.push(`Service Fee: ${jsonData.priceBreakdown.serviceFee.price}`);
        }
      }

      // Deduplicate and clean images
      const cleanedImages = deduplicateImages(detailedItem.images || []);

      // Create standardized listing input
      const standardizedInput: StandardizedListingInput = {
        id: detailedItem.post_url,
        url: detailedItem.post_url,
        post_url: detailedItem.post_url,
        title: jsonData.title || detailedItem.rawText || "Airbnb Listing",
        description: jsonData.description || detailedItem.rawText || "",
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
      
      // Return a basic standardized input on error
      return {
        id: detailedItem.post_url,
        url: detailedItem.post_url,
        post_url: detailedItem.post_url,
        title: "Airbnb Listing (Error)",
        description: "Error processing Airbnb listing",
        price: "",
        location: sourceCityName,
        images: [],
        post_time_iso_scraped: new Date().toISOString(),
        post_time_text_scraped: "posted: now",
        attributes: [],
        jsonDataFromDetail: {},
        scrapedSuccessfully: false,
        feedIdForProcessing: feedId,
        userIdForProcessing: userId,
        sourceCityNameForProcessing: sourceCityName,
      };
    }
  }
} 