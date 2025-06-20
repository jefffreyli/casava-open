// backend/src/sources/IScraper.ts
import { Source } from "@prisma/client";

// Raw item from initial scraping (list/search page)
export interface RawItem {
  id: string;
  url: string;
  title?: string;
  price?: string;
  location?: string;
  postTime?: string;
  images?: string[];
}

// Detailed item from detail page scraping
export interface DetailedItem {
  post_url: string;
  rawHtml: string;
  rawText: string;
  images: string[];
  jsonData?: any;
  attributes?: string[];
  scrapedSuccessfully: boolean;
  extractedPostTime?: string;
  extractedPostTimeText?: string;
  extractedUpdatedTimeText?: string;
  extractedAvailableDateText?: string;
  extractedPrice?: string;
}

// Input for LLM processing
export interface StandardizedListingInput {
  id: string;
  url: string;
  post_url: string;
  title: string;
  description: string;
  price: string;
  location: string;
  images: string[];
  post_time_iso_scraped?: string;
  post_time_text_scraped?: string;
  updated_time_text_scraped?: string;
  available_date_hint_scraped?: string;
  attributes?: string[];
  jsonDataFromDetail?: any;
  scrapedSuccessfully: boolean;
  initialDescription?: string;
  feedIdForProcessing: string;
  userIdForProcessing: string;
  sourceCityNameForProcessing: string;
}

// The universal scraper interface that all source-specific scrapers must implement
export interface IScraper {
  /**
   * Scrapes a source's main list/search page and returns an array of basic item data
   * @param source The source configuration
   * @param maxItems Maximum number of items to return (optional)
   * @returns Array of raw items with basic information
   */
  getLatestItems(source: Source, maxItems?: number): Promise<RawItem[]>;

  /**
   * Takes a RawItem and scrapes its detail page to get full content
   * @param rawItem The raw item from getLatestItems
   * @param feedIdForLogging For logging purposes
   * @returns Detailed item with full scraped content
   */
  getItemDetails(
    rawItem: RawItem,
    feedIdForLogging: string
  ): Promise<DetailedItem>;

  /**
   * Optional pre-processing step to clean and structure data before LLM processing
   * @param detailedItem The detailed item from getItemDetails
   * @param feedId Feed ID for processing context
   * @param userId User ID for processing context
   * @param sourceCityName City name for processing context
   * @returns Standardized input ready for LLM processing
   */
  normalize?(
    detailedItem: DetailedItem,
    feedId: string,
    userId: string,
    sourceCityName: string
  ): Promise<StandardizedListingInput>;
}
