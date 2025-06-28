import { ApifyClient } from "apify-client";
import puppeteer, { Browser, Page } from "puppeteer";
import puppeteerCore from "puppeteer-core";
import chromium from "@sparticuz/chromium";
import * as cheerio from "cheerio";
import { Source } from "@prisma/client";
import {
  IScraper,
  RawItem,
  DetailedItem,
  StandardizedListingInput,
} from "../IScraper.js";
import { deduplicateImages } from "../../utils/image-utils.js";
import logger from "../../utils/logger.js";
import { BrowserPool } from "../../utils/browser-pool.js";
import RedNotePreprocessor from "./preprocessor.js";
import dotenv from "dotenv";

dotenv.config();

const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN;
const APIFY_ACTOR_ID = process.env.REDNOTE_APIFY_ACTOR_ID || "your-rednote-actor-id"; // TODO: Replace with actual actor ID
const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;
const DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000;
const MAX_RETRIES_PER_PAGE = 2;
const RETRY_DELAY_MS = 3000;
const MAX_CONCURRENT_SESSIONS = parseInt(process.env.MAX_CONCURRENT_SESSIONS || "8", 10);

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Helper function to launch browser (serverless-compatible)
async function launchBrowser(): Promise<any> {
  const isProduction = process.env.NODE_ENV === 'production';
  const isVercel = process.env.VERCEL === '1';
  const isAWSLambda = process.env.AWS_LAMBDA_FUNCTION_NAME;
  
  // Use serverless browser in production/serverless environments
  if (isProduction || isVercel || isAWSLambda) {
    logger.info('[RednoteApifyScraper] Launching serverless Chromium browser');
    
    // Configure chromium for serverless
    chromium.setGraphicsMode = false;
    
    return await puppeteerCore.launch({
      args: [
        ...chromium.args,
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding'
      ],
      defaultViewport: { width: 1920, height: 1080 },
      executablePath: await chromium.executablePath(),
      headless: true,
    });
  } else {
    // Use local Puppeteer for development
    logger.info('[RednoteApifyScraper] Launching local Puppeteer browser');
    
    return await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor',
      ]
    });
  }
}

// Singleton browser pool instance
let browserPool: BrowserPool | null = null;

function getBrowserPool(): BrowserPool {
  if (!browserPool && BRIGHTDATA_WEBSOCKET_URL) {
    browserPool = new BrowserPool(BRIGHTDATA_WEBSOCKET_URL, MAX_CONCURRENT_SESSIONS);
    logger.info(`[RednoteApifyScraper] Browser pool initialized with max ${MAX_CONCURRENT_SESSIONS} concurrent sessions`);
  }
  if (!browserPool) {
    throw new Error("Browser pool could not be initialized - missing WebSocket URL");
  }
  return browserPool;
}

// URL normalization function to ensure consistent identifiers
function normalizeUrl(url: string): string {
  if (!url) return url;

  try {
    const urlObj = new URL(url);

    // For Rednote URLs, remove query parameters that change frequently
    if (urlObj.hostname.includes("xiaohongshu.com")) {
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

// No longer needed - we extract images directly from HTML

// Parse timestamp from Rednote format
function parseTimestamp(timestamp: string | number): string {
  if (!timestamp) return new Date().toISOString();

  try {
    // Handle both string and number timestamps
    const date = new Date(timestamp);
    return date.toISOString();
  } catch (e) {
    return new Date().toISOString();
  }
}

export class RednoteApifyScraper implements IScraper {
  private client: ApifyClient;

  constructor() {
    if (!APIFY_API_TOKEN) {
      throw new Error("APIFY_API_TOKEN is required for Rednote Apify scraper");
    }
    // BrightData is optional for Rednote - we'll use local Puppeteer for individual page scraping
    this.client = new ApifyClient({
      token: APIFY_API_TOKEN,
    });
  }

  async getLatestItems(source: Source, maxItems?: number): Promise<RawItem[]> {
    logger.info(
      `[RednoteApifyScraper] Starting Apify actor for source: ${
        source.id
      }. Max items: ${maxItems || "all"}`
    );

    try {
      // Extract keywords from source.url or use a default search term
      // The source.url could contain search keywords or be structured as a search query
      const keywords = this.extractKeywordsFromSource(source);

      // Prepare Actor input based on the api-input-example.json
      const input = {
        keywords: keywords,
        maxItems: maxItems || 20,
      };

      logger.info(
        `[RednoteApifyScraper] Running Apify actor with input: ${JSON.stringify(
          input
        )}`
      );

      // Run the Actor and wait for it to finish
      const run = await this.client.actor(APIFY_ACTOR_ID).call(input);

      logger.info(
        `[RednoteApifyScraper] Actor run completed. Run ID: ${run.id}`
      );
      logger.info(
        `[RednoteApifyScraper] Dataset URL: https://console.apify.com/storage/datasets/${run.defaultDatasetId}`
      );

      // Fetch results from the run's dataset
      const { items } = await this.client
        .dataset(run.defaultDatasetId)
        .listItems();

      logger.info(
        `[RednoteApifyScraper] Retrieved ${items.length} items from dataset`
      );

      // Limit the items to the requested maxItems
      const limitedItems = items.slice(0, maxItems || 20);
      logger.info(
        `[RednoteApifyScraper] Limited to ${limitedItems.length} items as requested`
      );

      // Transform Apify results to RawItem format - ONLY extract the links and basic info
      const rawItems: RawItem[] = limitedItems.map(
        (item: any, index: number) => {
          const postId = item.item?.id || `rednote-post-${index}-${Date.now()}`;
          const postUrl = item.link || `https://www.xiaohongshu.com/explore/${postId}`;
          const normalizedId = normalizeUrl(postUrl);

          // Create basic title from display_title or fallback
          const title = item.item?.note_card?.display_title || "Rednote Post";

          return {
            id: normalizedId,
            url: postUrl, // This is the link we'll visit in getItemDetails
            title: title.length > 100 ? title.substring(0, 100) + "..." : title,
            price: "", // Will be extracted from individual page
            location: source.city || "", // Use the source city as default
            postTime: parseTimestamp(item.scrapedAt),
            images: [], // Will be extracted from individual page
          };
        }
      );

      logger.info(
        `[RednoteApifyScraper] Transformed ${rawItems.length} items to RawItem format`
      );
      return rawItems;
    } catch (error) {
      logger.error(`[RednoteApifyScraper] Error in getLatestItems: ${error}`);
      throw new Error(`Failed to scrape Rednote: ${error}`);
    }
  }

  async getItemDetails(
    rawItem: RawItem,
    feedIdForLogging: string
  ): Promise<DetailedItem> {
    let browser: Browser | null = null;
    let page: Page | null = null;
    let success = false;
    let rawHtml = "";
    let rawText = "";
    let detailPageImages: string[] = [];
    let jsonData: any = null;
    let attributes: string[] = [];
    let extractedPostTime: string | undefined;
    let extractedPostTimeText: string | undefined;

    logger.info(
      `[RednoteApifyScraper] Detail page SCRAPE with local Puppeteer for: ${rawItem.url}`
    );

    for (let attempt = 1; attempt <= MAX_RETRIES_PER_PAGE; attempt++) {
      try {
        // Launch serverless-compatible browser
        browser = await launchBrowser();
        if (!browser) {
          throw new Error('Failed to launch browser');
        }

        page = await browser.newPage();

        // Set headers and viewport for Rednote
        await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1920, height: 1080 });
        
        // Set Chinese language headers
        await page.setExtraHTTPHeaders({
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
        });

        await page.setDefaultNavigationTimeout(DETAIL_PAGE_FETCH_TIMEOUT_MS);

        logger.info(
          `[RednoteApifyScraper] Navigating to ${rawItem.url} (Attempt ${attempt})`
        );
        
        const detailRes = await page.goto(rawItem.url, {
          waitUntil: "domcontentloaded",
        });

        if (detailRes && detailRes.ok()) {
          // Wait a bit for dynamic content to load
          await delay(2000);
          
          const detailHtml = await page.content();
          rawHtml = detailHtml;

          logger.info(
            `[RednoteApifyScraper] Processing HTML with RedNote preprocessor for ${rawItem.url}`
          );

          // Use the preprocessor to extract structured data from HTML
          const preprocessedPost = RedNotePreprocessor.processHTML(detailHtml, rawItem.url);
          
          if (preprocessedPost) {
            logger.info(
              `[RednoteApifyScraper] Preprocessor successfully extracted data from ${rawItem.url}`
            );

            // Use preprocessed data
            const extractedTitle = preprocessedPost.title;
            const extractedContent = preprocessedPost.description;
            const authorName = preprocessedPost.author;
            detailPageImages = [...preprocessedPost.images];

            // Create combined text for LLM processing
            rawText = [
              extractedTitle,
              extractedContent,
              `Author: ${authorName || 'Unknown'}`,
              `URL: ${preprocessedPost.url}`,
              `Images: ${detailPageImages.length} images`
            ].filter(Boolean).join('\n\n');

            // Build attributes from preprocessed data
            if (authorName) attributes.push(`Author: ${authorName}`);
            if (extractedTitle) attributes.push(`Title: ${extractedTitle}`);
            if (detailPageImages.length > 0) attributes.push(`Images: ${detailPageImages.length}`);

            // Create JSON data structure with preprocessed data
            jsonData = {
              rednote_post_id: preprocessedPost.id,
              rednote_post_url: preprocessedPost.url || rawItem.url,
              extracted_title: extractedTitle,
              extracted_content: extractedContent,
              extracted_author: authorName,
              extracted_images: detailPageImages,
              preprocessed_at: preprocessedPost.scrapedAt,
              scrape_timestamp: new Date().toISOString(),
              scrape_method: 'local_puppeteer'
            };

            success = true;
            extractedPostTime = rawItem.postTime;
            extractedPostTimeText = `scraped: ${new Date().toLocaleString()}`;

            logger.info(
              `[RednoteApifyScraper] Successfully scraped ${rawItem.url} with preprocessor. ` +
              `Images: ${detailPageImages.length}, Text length: ${rawText.length}, Author: ${authorName || 'Unknown'}`
            );
          } else {
            logger.warn(
              `[RednoteApifyScraper] Preprocessor failed to extract data from ${rawItem.url}, using fallback extraction`
            );
            
            // Fallback: basic text extraction without preprocessor
            const $d = cheerio.load(detailHtml);
            rawText = $d('body').text().replace(/\s+/g, ' ').trim();
            
            jsonData = {
              rednote_post_url: rawItem.url,
              extracted_title: rawItem.title || "RedNote Post",
              scrape_timestamp: new Date().toISOString(),
              scrape_method: 'local_puppeteer_fallback'
            };
            
            success = true;
          }

          break; // Success, exit retry loop

        } else {
          throw new Error(`Failed to load page, status: ${detailRes?.status()}`);
        }

      } catch (error) {
        logger.warn(
          `[RednoteApifyScraper] Attempt ${attempt} failed for ${rawItem.url}: ${error}`
        );

        if (attempt === MAX_RETRIES_PER_PAGE) {
          logger.error(
            `[RednoteApifyScraper] All ${MAX_RETRIES_PER_PAGE} attempts failed for ${rawItem.url}`
          );
        } else {
          await delay(RETRY_DELAY_MS);
        }
      } finally {
        if (page) {
          await page.close().catch(() => {});
          page = null;
        }
        if (browser) {
          await browser.close().catch(() => {});
          browser = null;
        }
      }
    }

    return {
      post_url: rawItem.url,
      rawHtml: rawHtml,
      rawText: rawText || rawItem.title || "",
      images: deduplicateImages(detailPageImages),
      jsonData: jsonData,
      attributes: attributes,
      scrapedSuccessfully: success,
      extractedPostTime: extractedPostTime,
      extractedPostTimeText: extractedPostTimeText,
    };
  }

  async normalize(
    detailedItem: DetailedItem,
    feedId: string,
    userId: string,
    sourceCityName: string
  ): Promise<StandardizedListingInput> {
    // Extract structured data from preprocessed JSON
    const jsonData = detailedItem.jsonData || {};
    const extractedTitle = jsonData.extracted_title || "";
    const extractedContent = jsonData.extracted_content || "";
    const extractedAuthor = jsonData.extracted_author || "";

    // Create a comprehensive description for LLM processing
    const descriptionParts = [];
    
    if (extractedTitle) {
      descriptionParts.push(`Title: ${extractedTitle}`);
    }
    
    if (extractedContent) {
      descriptionParts.push(`Content: ${extractedContent}`);
    }
    
    if (extractedAuthor) {
      descriptionParts.push(`Author: ${extractedAuthor}`);
    }
    
    if (detailedItem.images && detailedItem.images.length > 0) {
      descriptionParts.push(`Images: ${detailedItem.images.length} image(s) available`);
    }

    const comprehensiveDescription = descriptionParts.join('\n\n');

    // Create standardized input for LLM processing
    const normalizedItem: StandardizedListingInput = {
      id: jsonData.rednote_post_id || detailedItem.post_url.split('/').pop() || "unknown",
      url: detailedItem.post_url,
      post_url: detailedItem.post_url,
      title: extractedTitle || "RedNote Housing Post",
      description: comprehensiveDescription || detailedItem.rawText || "",
      price: "", // Will be extracted by LLM from Chinese content
      location: sourceCityName || "",
      images: detailedItem.images || [],
      post_time_iso_scraped: detailedItem.extractedPostTime,
      post_time_text_scraped: detailedItem.extractedPostTimeText,
      updated_time_text_scraped: detailedItem.extractedUpdatedTimeText,
      available_date_hint_scraped: detailedItem.extractedAvailableDateText,
      attributes: detailedItem.attributes || [],
      jsonDataFromDetail: jsonData,
      scrapedSuccessfully: detailedItem.scrapedSuccessfully,
      initialDescription: extractedContent || detailedItem.rawText,
      feedIdForProcessing: feedId,
      userIdForProcessing: userId,
      sourceCityNameForProcessing: sourceCityName,
    };

    logger.info(
      `[RednoteApifyScraper] Normalized RedNote item ${normalizedItem.id} for LLM processing. ` +
      `Title: "${extractedTitle}", Content length: ${extractedContent.length}, Images: ${detailedItem.images?.length || 0}`
    );

    return normalizedItem;
  }

  /**
   * Extract search keywords from source configuration
   * This could be from source.url, source.name, or source metadata
   */
  private extractKeywordsFromSource(source: Source): string[] {
    // Default keywords related to subleasing only
    const defaultKeywords = ["转租"];

    try {
      // If source.url contains search terms, extract them
      if (source.url) {
        const url = new URL(source.url);
        const searchParams = url.searchParams;
        
        // Check for common search parameter names
        const query = searchParams.get("q") || 
                     searchParams.get("query") || 
                     searchParams.get("search") ||
                     searchParams.get("keywords");
        
        if (query) {
          return query.split(/[,\s]+/).filter(k => k.length > 0);
        }
      }

      // If source name contains keywords, use those
      if (source.name && source.name.trim()) {
        const nameKeywords = source.name.split(/[,\s]+/).filter(k => k.length > 0);
        if (nameKeywords.length > 0) {
          return nameKeywords;
        }
      }

      // Fall back to city-specific Chinese sublease keywords if city is available
      if (source.city) {
        const cityLower = source.city.toLowerCase();
        
        // Map cities to Chinese sublease keywords (matching feed.service.ts logic)
        if (cityLower.includes("seattle")) {
          return ["西雅图转租"];
        } else if (cityLower.includes("new york")) {
          return ["纽约转租"];
        } else if (cityLower.includes("san francisco")) {
          return ["旧金山转租"];
        } else {
          // Generic city-based sublease keywords for other cities
          return [`${source.city}转租`];
        }
      }

      return defaultKeywords;
    } catch (e) {
      logger.warn(`[RednoteApifyScraper] Error extracting keywords from source: ${e}`);
      return defaultKeywords;
    }
  }
} 