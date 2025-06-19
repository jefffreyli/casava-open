// backend/src/services/scraping.service.ts
import puppeteer, { Browser, Page } from "puppeteer";
import * as cheerio from "cheerio";
import { StandardizedListing } from "../types/listing.types.js";
import { batchProcessListings } from "./processing.service.js";
import { deduplicateImages } from "../utils/image-utils.js";
import { simplePLimit } from "../utils/simplePLimit.js";
import logger from "../utils/logger.js";
import { prisma } from "../utils/prisma.js";
import {
  InitialScrapeStatus,
  ListingSource,
  ContactMethod,
  ListingIntent,
  Prisma,
  ScrapeStatus,
  Feed as PrismaFeed,
  Source as PrismaSource,
  Listing as PrismaListing,
} from "@prisma/client";
import crypto from "crypto";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;
const FB_API_KEY = process.env.FB_API_KEY;
const BRIGHTDATA_FACEBOOK_DATASET_ID =
  process.env.BRIGHTDATA_FACEBOOK_DATASET_ID;
const BRIGHTDATA_API_BASE_URL = "https://api.brightdata.com/datasets/v3";

const SEARCH_PAGE_FETCH_TIMEOUT_MS = 90000;
const DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000;
const DETAIL_PAGE_FETCH_DELAY_MS = 1000; // For Craigslist
const CRON_DETAIL_PAGE_FETCH_DELAY_MS = 500; // For Craigslist
const CONCURRENT_DETAIL_FETCHES = 3; // For Craigslist
const MAX_RETRIES_PER_PAGE = 2;
const RETRY_DELAY_MS = 3000;
const CONCURRENT_LLM_CALLS = 3;
const MAX_LISTINGS_PER_FULL_RUN = parseInt(
  process.env.MAX_LISTINGS_PER_FULL_RUN || "15",
  10
);
const MAX_ITEMS_FOR_CHANGE_CHECK = parseInt(
  process.env.MAX_ITEMS_FOR_CHANGE_CHECK || "25",
  10
);
const MAX_FB_POSTS_TO_FETCH_PER_RUN = parseInt(
  process.env.MAX_FB_POSTS_TO_FETCH_PER_RUN || "15",
  10
);

// Constants for Bright Data polling
const FB_SNAPSHOT_POLLING_INTERVAL_MS =
  parseInt(process.env.FB_SNAPSHOT_POLLING_INTERVAL_MS || "30000", 10) || 30000; // 30 seconds
const FB_MAX_POLLING_ATTEMPTS =
  parseInt(process.env.FB_MAX_POLLING_ATTEMPTS || "20", 10) || 20; // Max 20 attempts (30s * 20 = 10 minutes)

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// URL normalization function to ensure consistent identifiers
function normalizeUrl(url: string): string {
  if (!url) return url;

  try {
    const urlObj = new URL(url);

    // For Craigslist URLs, remove query parameters that change frequently
    if (urlObj.hostname.includes("craigslist.org")) {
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

// Global duplicate detection function
async function checkForGlobalDuplicates(
  listings: StandardizedListing[],
  feedSourceType: ListingSource
): Promise<StandardizedListing[]> {
  if (listings.length === 0) return listings;

  const uniqueListings: StandardizedListing[] = [];

  for (const listing of listings) {
    const normalizedUrl = normalizeUrl(listing.postUrl);

    // Check if this URL already exists in the database
    const existingListing = await prisma.listing.findFirst({
      where: {
        OR: [
          { postUrl: listing.postUrl },
          { postUrl: normalizedUrl },
          // Also check for content-based duplicates
          {
            AND: [
              { title: listing.title },
              { addressCity: listing.address?.city },
              { price: typeof listing.price === "number" ? listing.price : 0 },
              { source: feedSourceType },
            ],
          },
        ],
      },
    });

    if (!existingListing) {
      uniqueListings.push(listing);
      logger.debug(
        `[ScrapingService] Listing is unique: ${listing.title} - ${normalizedUrl}`
      );
    } else {
      logger.info(
        `[ScrapingService] Skipping duplicate listing: ${listing.title} - ${normalizedUrl} (exists as ${existingListing.casavaId})`
      );
    }
  }

  logger.info(
    `[ScrapingService] Global deduplication: ${listings.length} -> ${uniqueListings.length} unique listings`
  );
  return uniqueListings;
}

async function fetchAndParseHtmlSearchResults(
  searchPageUrl: string,
  feedIdForLogging: string,
  maxItemsToParse?: number
): Promise<any[]> {
  let browser: Browser | null = null;
  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Fetching HTML search results from: ${searchPageUrl}. Max items to parse: ${
      maxItemsToParse || "all"
    }`
  );

  try {
    if (!BRIGHTDATA_WEBSOCKET_URL) {
      throw new Error(
        "BrightData WebSocket URL (BRIGHTDATA_SCRAPING_BROWSER_URL) is not configured for Craigslist."
      );
    }
    browser = await puppeteer.connect({
      browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
      defaultViewport: null,
    });
    const page: Page = await browser.newPage();

    const headersToSet: Record<string, string> = {};

    try {
      const urlObj = new URL(searchPageUrl);
      if (
        urlObj.hostname.endsWith(".ngrok.io") ||
        urlObj.hostname.endsWith(".ngrok-free.app")
      ) {
        headersToSet["ngrok-skip-browser-warning"] = "true";
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Setting ngrok-skip-browser-warning header for URL: ${searchPageUrl}`
        );
      }
    } catch (e) {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Invalid searchPageUrl for ngrok header check: ${searchPageUrl}. Error: ${
          (e as Error).message
        }`
      );
    }

    if (Object.keys(headersToSet).length > 0) {
      await page.setExtraHTTPHeaders(headersToSet);
    }

    await page.setDefaultNavigationTimeout(SEARCH_PAGE_FETCH_TIMEOUT_MS);

    const response = await page.goto(searchPageUrl, {
      waitUntil: "networkidle0",
    });

    if (!response || !response.ok()) {
      const status = response?.status();
      const pageContentForError = await page
        .content()
        .catch(() => "Could not get page content for error");
      logger.error(
        `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Failed to load search page ${searchPageUrl}, status: ${status}. Page content snippet: ${pageContentForError.substring(
          0,
          500
        )}`
      );
      throw new Error(
        `Failed to load search page ${searchPageUrl}, status: ${status}`
      );
    }

    const htmlContent = await page.content();
    await page.close();

    const $ = cheerio.load(htmlContent);
    const items: any[] = [];

    // Primary selectors - most reliable and commonly used
    const primarySelectors = [
      "li.cl-search-result",
      "div.cl-search-result",
      ".result-row",
    ];

    // Secondary selectors - fallback options
    const secondarySelectors = [
      "li.cl-static-search-result",
      ".gallery-card",
      ".posting-result",
    ];

    let listingElements = $(primarySelectors.join(", "));

    if (listingElements.length === 0) {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] No listings found with primary selectors. Trying secondary selectors.`
      );
      listingElements = $(secondarySelectors.join(", "));
    }

    const elementsToProcess = maxItemsToParse
      ? listingElements.slice(0, maxItemsToParse)
      : listingElements;

    logger.info(
      `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Found ${listingElements.length} potential listings, processing up to ${elementsToProcess.length} from HTML search page.`
    );

    elementsToProcess.each((_idx, el) => {
      const $el = $(el);
      let title = "";
      let post_url: string | undefined = undefined;
      let source_id_from_element: string | undefined =
        $el.attr("data-pid") || $el.attr("data-id");

      let titleAnchor = $el
        .find(
          'a.posting-title, .title a, a.cl-search-result-title, a.cl-app-anchor[data-qa-id="posting-title-link"]'
        )
        .first();
      if (titleAnchor.length > 0) {
        title = titleAnchor.text().trim();
        post_url = titleAnchor.attr("href");
      } else if ($el.hasClass("cl-static-search-result")) {
        const staticAnchor = $el.find("a").first();
        title =
          staticAnchor.find("div.title").text().trim() ||
          $el.attr("title") ||
          "";
        post_url = staticAnchor.attr("href");
      } else {
        const anchor = $el.find('a[href*=".html"]').first();
        if (anchor.length > 0) {
          post_url = anchor.attr("href");
          title =
            anchor.text().trim() ||
            $el.find(".title").text().trim() ||
            "Untitled Listing";
        }
      }

      if (!post_url && source_id_from_element) {
        const baseDomain = new URL(searchPageUrl).hostname;
        post_url = `https://${baseDomain}/d/some-category-path/${source_id_from_element}.html`; // This might need refinement
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Constructed post_url ${post_url} from data-pid/data-id. May need path adjustment.`
        );
      }

      if (!title || !post_url) {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Skipping item due to missing title or URL. Title: '${title}', URL: '${post_url}'. Element HTML: ${$el
            .html()
            ?.substring(0, 200)}...`
        );
        return;
      }

      if (post_url && !post_url.startsWith("http")) {
        try {
          post_url = new URL(post_url, searchPageUrl).toString();
        } catch (e) {
          logger.warn(
            `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Invalid relative URL found: ${post_url}. Skipping. Error: ${
              (e as Error).message
            }`
          );
          return;
        }
      }
      if (!post_url) return;

      const priceStr = $el
        .find(
          ".price, .priceinfo, .cl-price, div.details > div.price, span.price"
        )
        .first()
        .text()
        .trim();
      const locationText = $el
        .find(
          ".meta-hood, .location, .cl-location, div.details > div.location, span.supertitle"
        )
        .first()
        .text()
        .trim()
        .replace(/[()]/g, "");

      let postDateISO = $el.find("time[datetime]").attr("datetime");
      let scrapedPostDateText = $el.find("time.timeago").text().trim();

      if (!postDateISO) {
        const dateTextElement = $el.find(".meta-date, .cl-timestamp").first();
        if (dateTextElement.length > 0) {
          scrapedPostDateText =
            dateTextElement.text().trim() || scrapedPostDateText;
          const parsedFallback = new Date(scrapedPostDateText);
          if (!isNaN(parsedFallback.getTime())) {
            postDateISO = parsedFallback.toISOString();
          }
        }
      }

      const searchPageImages: string[] = [];
      $el
        .find(
          ".cl-gallery-image img, .slide img, img[data-src], .cl-search-result-image img, .swipe-wrap img, .gallery-inner img, .swipe-wrap div[style*='background-image']"
        )
        .each((_imgIdx, imgEl) => {
          let imgSrc = $(imgEl).attr("src") || $(imgEl).attr("data-src");
          if (!imgSrc && $(imgEl).css("background-image")) {
            const bgImage = $(imgEl).css("background-image");
            if (bgImage && bgImage.includes("url(")) {
              imgSrc = bgImage
                .replace(/^url\(['"]?/, "")
                .replace(/['"]?\)$/, "");
            }
          }
          if (imgSrc && imgSrc.startsWith("url("))
            imgSrc = imgSrc.replace(/^url\(['"]?/, "").replace(/['"]?\)$/, "");

          if (imgSrc) {
            if (!imgSrc.startsWith("http") && !imgSrc.startsWith("data:")) {
              try {
                imgSrc = new URL(imgSrc, searchPageUrl).toString();
              } catch (e) {
                imgSrc = undefined;
              }
            }
            if (
              imgSrc &&
              (imgSrc.startsWith("data:image") || imgSrc.startsWith("http")) &&
              !searchPageImages.includes(imgSrc)
            ) {
              searchPageImages.push(imgSrc);
            }
          }
        });

      // Log image extraction results
      if (searchPageImages.length > 0) {
        logger.debug(
          `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Found ${searchPageImages.length} images for listing: ${post_url}`
        );
      }

      items.push({
        id: source_id_from_element || post_url,
        title,
        post_url,
        initialDescription:
          $el.find(".posting-body .ilia-reset-font").text().trim() || "",
        postDateISO: postDateISO
          ? new Date(postDateISO).toISOString()
          : undefined,
        scrapedPostDateText: scrapedPostDateText || undefined,
        priceStr,
        locationText,
        searchPageImages,
      });
    });

    logger.info(
      `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Successfully parsed ${items.length} items from HTML search results.`
    );
    return items;
  } catch (error) {
    // Try to get page content for debugging
    let pageContentSnippet = "N/A";
    if (browser) {
      try {
        const pages = await browser.pages();
        if (pages.length > 0) {
          pageContentSnippet = (await pages[0].content()).substring(0, 500);
        }
      } catch (e) {
        // Ignore
      }
    }

    logger.error(
      `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Error fetching or parsing HTML search results from ${searchPageUrl}: ${
        (error as Error).message
      }. Page content snippet: ${pageContentSnippet}`,
      { stack: (error as Error).stack }
    );
    throw error;
  } finally {
    if (browser && browser.isConnected()) {
      try {
        await browser.disconnect();
      } catch (e) {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}][Craigslist] Error disconnecting browser after HTML search results: ${
            (e as Error).message
          }`
        );
      }
    }
  }
}

export async function scrapeDetailPageWithNewSession(
  itemData: { post_url: string; title: string },
  feedIdForLogging: string
): Promise<{
  post_url: string;
  rawHtmlDescription: string;
  rawTextDescription: string;
  detailPageImages: string[];
  jsonDataFromDetail: any;
  scrapedSuccessfully: boolean;
  extractedPostTime?: string;
  extractedPostTimeText?: string;
  extractedUpdatedTimeText?: string;
  extractedAvailableDateText?: string;
}> {
  let browser: Browser | null = null;
  let success = false;
  let rawHtmlDescription = "";
  let rawTextDescription = "";
  let detailPageImages: string[] = [];
  let jsonDataFromDetail: any = null;
  let extractedPostTime: string | undefined;
  let extractedPostTimeText: string | undefined;
  let extractedUpdatedTimeText: string | undefined;
  let extractedAvailableDateText: string | undefined;

  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] Detail page SCRAPE (new session) for: ${itemData.post_url}`
  );

  for (let attempt = 1; attempt <= MAX_RETRIES_PER_PAGE; attempt++) {
    try {
      if (!BRIGHTDATA_WEBSOCKET_URL) {
        throw new Error(
          "BrightData WebSocket URL (BRIGHTDATA_SCRAPING_BROWSER_URL) is not configured for Craigslist detail."
        );
      }
      browser = await puppeteer.connect({
        browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
        defaultViewport: null,
      });
      const page: Page = await browser.newPage();

      const headersToSet: Record<string, string> = {};
      try {
        const urlObj = new URL(itemData.post_url);
        if (
          urlObj.hostname.endsWith(".ngrok.io") ||
          urlObj.hostname.endsWith(".ngrok-free.app")
        ) {
          headersToSet["ngrok-skip-browser-warning"] = "true";
        }
      } catch (e) {
        /* ignore */
      }

      if (Object.keys(headersToSet).length > 0) {
        await page.setExtraHTTPHeaders(headersToSet);
      }

      await page.setDefaultNavigationTimeout(DETAIL_PAGE_FETCH_TIMEOUT_MS);

      logger.info(
        `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] Navigating to ${itemData.post_url} (Attempt ${attempt})`
      );
      const detailRes = await page.goto(itemData.post_url, {
        waitUntil: "domcontentloaded",
      });

      if (detailRes && detailRes.ok()) {
        const detailHtml = await page.content();
        const $d = cheerio.load(detailHtml);

        const postingInfos = $d(".postinginfos p.postinginfo.reveal");
        postingInfos.each((_i, el) => {
          const $infoEl = $d(el);
          const textContent = $infoEl.text().toLowerCase();
          const timeTag = $infoEl.find("time.date.timeago");
          const datetimeAttr = timeTag.attr("datetime");
          const timeText = timeTag.text().trim();

          if (textContent.includes("posted")) {
            extractedPostTime = datetimeAttr || extractedPostTime;
            extractedPostTimeText = `posted: ${
              timeText ||
              $infoEl
                .text()
                .replace(/posted/i, "")
                .trim()
            }`;
          } else if (textContent.includes("updated")) {
            if (!extractedPostTime && datetimeAttr)
              extractedPostTime = datetimeAttr;
            extractedUpdatedTimeText = `updated: ${
              timeText ||
              $infoEl
                .text()
                .replace(/updated/i, "")
                .trim()
            }`;
          }
        });
        if (!extractedPostTime) {
          const genericTimeTag = $d(
            "header.dateReplyBar time.date.timeago[datetime]"
          ).first();
          if (genericTimeTag.length > 0) {
            extractedPostTime = genericTimeTag.attr("datetime");
            extractedPostTimeText = `posted: ${genericTimeTag.text().trim()}`;
          }
        }

        const attrGroup = $d(".attrgroup");
        if (attrGroup.length > 0) {
          const availableDateSpan = attrGroup
            .find('span:contains("available")')
            .first();
          if (availableDateSpan.length > 0) {
            const dateText = availableDateSpan.find("b").text().trim();
            if (dateText) {
              extractedAvailableDateText = dateText;
            } else {
              const fullText = availableDateSpan
                .text()
                .replace(/available/i, "")
                .trim();
              if (fullText) extractedAvailableDateText = fullText;
            }
          }
          const dateInput = attrGroup.find(
            'input[data-attr="housing_movein_date"][type="date"]'
          );
          if (dateInput.length > 0 && dateInput.attr("value")) {
            extractedAvailableDateText = dateInput.attr("value");
          }
        }

        const ldJsonScript = $d(
          'script[type="application/ld+json"]#ld_posting_data'
        ).html();
        if (ldJsonScript) {
          try {
            jsonDataFromDetail = JSON.parse(ldJsonScript);
          } catch (e) {
            logger.warn(
              `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] Error parsing JSON-LD from ${
                itemData.post_url
              }: ${(e as Error).message}`
            );
          }
        }

        const postingBodyElement = $d("#postingbody");
        if (postingBodyElement.length > 0) {
          rawHtmlDescription = (postingBodyElement.html() || "")
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
            .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
            .replace(
              /<div class="print-information print-qrcode-container">[\s\S]*?<\/div>/i,
              ""
            )
            .replace(/QR Code Link to This Post/gi, "")
            .replace(/\s\s+/g, " ")
            .trim();
          rawTextDescription = postingBodyElement
            .text()
            .replace(/QR Code Link to This Post/gi, "")
            .replace(/\s\s+/g, " ")
            .trim();
        } else {
          logger.warn(
            `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] #postingbody not found on ${itemData.post_url}. Trying body.`
          );
          rawHtmlDescription = ($d("body").html() || "")
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
            .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
            .replace(/\s\s+/g, " ")
            .trim()
            .substring(0, 10000);
          rawTextDescription = ($d("body").text() || "")
            .replace(/\s\s+/g, " ")
            .trim()
            .substring(0, 7000);
        }

        const allFoundImageSources: {
          url: string;
          sourceContext: "imgList" | "thumbLink" | "genericImg";
        }[] = [];

        // 1. Extract from 'var imgList' (High Priority)
        $d("script").each((_idx, el) => {
          const scriptContent = $d(el).html();
          if (scriptContent && scriptContent.includes("var imgList =")) {
            try {
              const match = scriptContent.match(/var imgList\s*=\s*(\[.*?\]);/);
              if (match && match[1]) {
                const parsedImgList = JSON.parse(match[1]);
                if (Array.isArray(parsedImgList)) {
                  const imageUrls = parsedImgList.map(
                    (imgEntry: any) => imgEntry.url
                  );
                  // Apply deduplication to eliminate duplicate resolution variants
                  const deduplicatedImageUrls = deduplicateImages(imageUrls);
                  deduplicatedImageUrls.forEach((url) => {
                    if (
                      url &&
                      (url.startsWith("http") || url.startsWith("data:image"))
                    ) {
                      allFoundImageSources.push({
                        url,
                        sourceContext: "imgList",
                      });
                    }
                  });
                }
              }
            } catch (scriptParseError) {
              logger.warn(
                `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] Error parsing imgList: ${
                  (scriptParseError as Error).message
                }`
              );
            }
          }
        });

        // 2. Extract from common image selectors, prioritizing linked full images from thumbs
        $d(
          ".gallery img, .swipe img, .carousel img, .slider-image img, #imagecol img, .userbody img, figure.iw img, .slide img, .swipe-wrap .slide img, #thumbs a.thumb, .gallerynav a, #postingbody img, [data-imgsrc], [data-src], [data-thumb]"
        ).each((_idx, imgEl) => {
          const $imgElement = $d(imgEl);
          let imageUrl: string | undefined;
          let context: "thumbLink" | "genericImg" = "genericImg";

          if ($imgElement.is("a")) {
            // If it's an anchor tag, it might link to a larger image
            const href = $imgElement.attr("href");
            if (href && href.match(/\.(jpeg|jpg|gif|png)$/i)) {
              imageUrl = href;
              context = "thumbLink"; // Higher quality if linked from a thumbnail structure
            } else if ($imgElement.find("img").length > 0) {
              // Fallback to img src if href is not an image
              imageUrl =
                $imgElement.find("img").attr("src") ||
                $imgElement.find("img").attr("data-src");
            }
          } else {
            // If it's a direct image tag
            imageUrl =
              $imgElement.attr("src") ||
              $imgElement.attr("data-src") ||
              $imgElement.attr("data-imgsrc") ||
              $imgElement.attr("data-thumb");
          }

          if (imageUrl && imageUrl.startsWith("url(")) {
            // Handle CSS background images
            imageUrl = imageUrl
              .replace(/^url\(['"]?/, "")
              .replace(/['"]?\)$/, "");
          }

          // Resolve relative URLs
          if (imageUrl) {
            if (!imageUrl.startsWith("http") && !imageUrl.startsWith("data:")) {
              try {
                imageUrl = new URL(imageUrl, itemData.post_url).toString();
              } catch (e) {
                imageUrl = undefined;
              }
            } else if (imageUrl.startsWith("//")) {
              // Handle protocol-relative URLs
              try {
                const base = new URL(itemData.post_url);
                imageUrl = `${base.protocol}${imageUrl}`;
              } catch (e) {
                imageUrl = undefined;
              }
            }

            if (
              imageUrl &&
              (imageUrl.startsWith("http") || imageUrl.startsWith("data:image"))
            ) {
              allFoundImageSources.push({
                url: imageUrl,
                sourceContext: context,
              });
            }
          }
        });

        // 3. Deduplicate and prioritize based on URL patterns and source context
        const imageQualityMap = new Map<
          string,
          { url: string; qualityScore: number }
        >();

        const getResolutionScore = (url: string): number => {
          if (url.includes("1200x900")) return 5;
          if (url.includes("600x450")) return 4;
          if (url.includes("300x300")) return 3;
          if (url.includes("50x50c")) return 1;
          return 2; // Generic or unknown resolution
        };

        allFoundImageSources.forEach((srcInfo) => {
          // Extract a base ID from the URL, e.g., "01616_2Z5PKHUUg9F_0jm0pO"
          // from "https://images.craigslist.org/01616_2Z5PKHUUg9F_0jm0pO_600x450.jpg"
          const nameMatch = srcInfo.url.match(
            /([a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)+)(?:_\d+x\d+c?)?\.\w+$/
          );
          const baseImageId = nameMatch ? nameMatch[1] : srcInfo.url; // Fallback to full URL if pattern fails

          let currentQualityScore = getResolutionScore(srcInfo.url);
          if (srcInfo.sourceContext === "imgList") currentQualityScore += 10; // Prioritize imgList
          if (srcInfo.sourceContext === "thumbLink") currentQualityScore += 5; // Prioritize links from thumbs over generic images

          const existingEntry = imageQualityMap.get(baseImageId);
          if (
            !existingEntry ||
            currentQualityScore > existingEntry.qualityScore
          ) {
            imageQualityMap.set(baseImageId, {
              url: srcInfo.url,
              qualityScore: currentQualityScore,
            });
          }
        });

        // Populate the final detailPageImages with the best URL for each baseImageId
        detailPageImages = Array.from(imageQualityMap.values())
          .sort((a, b) => b.qualityScore - a.qualityScore) // Optional: sort by quality
          .map((entry) => entry.url);

        success = true;
        break;
      } else {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] Failed to load ${
            itemData.post_url
          } (Attempt ${attempt}), status: ${detailRes?.status()}`
        );
      }
    } catch (err: any) {
      logger.error(
        `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] Error scraping ${itemData.post_url} (Attempt ${attempt}): ${err.message}`,
        { stack: err.stack }
      );
      if (attempt === MAX_RETRIES_PER_PAGE) {
        logger.error(
          `[ScrapingService][Feed:${feedIdForLogging}][CraigslistDetail] Max retries reached for ${itemData.post_url}.`
        );
      } else {
        await delay(RETRY_DELAY_MS * attempt);
      }
    } finally {
      if (browser && browser.isConnected()) {
        try {
          const pages = await browser.pages();
          for (const p of pages) {
            if (!p.isClosed()) await p.close();
          }
          await browser.disconnect();
        } catch (e) {
          /* ignore */
        }
      }
    }
  }

  return {
    post_url: itemData.post_url,
    rawHtmlDescription,
    rawTextDescription,
    detailPageImages,
    jsonDataFromDetail,
    scrapedSuccessfully: success,
    extractedPostTime,
    extractedPostTimeText,
    extractedUpdatedTimeText,
    extractedAvailableDateText,
  };
}

interface RawFacebookPost {
  id: string;
  url: string;
  text: string;
  timestamp: string;
  images: string[];
  authorName?: string;
  authorUrl?: string;
  groupName?: string;
  groupId?: string;
}

export async function scrapeFacebookGroupViaBrightData(
  groupUrl: string,
  feedIdForLogging: string,
  maxPostsToFetch: number = MAX_FB_POSTS_TO_FETCH_PER_RUN
): Promise<StandardizedListing[]> {
  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Fetching posts from: ${groupUrl} via Bright Data API. Max posts to process: ${maxPostsToFetch}`
  );

  if (!FB_API_KEY) {
    logger.error(
      `[ScrapingService][Feed:${feedIdForLogging}][Facebook] FB_API_KEY is not configured.`
    );
    throw new Error("Facebook API key not configured.");
  }
  if (!BRIGHTDATA_FACEBOOK_DATASET_ID) {
    logger.error(
      `[ScrapingService][Feed:${feedIdForLogging}][Facebook] BRIGHTDATA_FACEBOOK_DATASET_ID is not configured.`
    );
    throw new Error("Bright Data Facebook Dataset ID not configured.");
  }

  const payloadItem: { url: string; num_of_posts?: number } = { url: groupUrl };
  if (maxPostsToFetch > 0) {
    payloadItem.num_of_posts = maxPostsToFetch;
  }
  const payload = [payloadItem];
  const triggerUrl = `${BRIGHTDATA_API_BASE_URL}/trigger?dataset_id=${BRIGHTDATA_FACEBOOK_DATASET_ID}&include_errors=true`; // format=json is default for trigger, we'll parse text

  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Triggering Bright Data dataset: ${BRIGHTDATA_FACEBOOK_DATASET_ID} for URL: ${groupUrl} with payload: ${JSON.stringify(
      payload
    )}`
  );

  let snapshotId: string | null = null;

  try {
    const triggerResponse = await fetch(triggerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${FB_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    let triggerResponseText = "";
    if (!triggerResponse.ok) {
      try {
        triggerResponseText = await triggerResponse.text(); // Attempt to get error body
      } catch (e) {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Could not read error body from trigger response. Status: ${triggerResponse.status}`
        );
        triggerResponseText = `Failed to read error body. Status: ${triggerResponse.status}`;
      }
      logger.error(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Bright Data API trigger error for ${groupUrl}. Status: ${triggerResponse.status}. Endpoint: ${triggerUrl}. Body: ${triggerResponseText}`
      );
      throw new Error(
        `Bright Data API trigger request failed with status ${triggerResponse.status}: ${triggerResponseText}`
      );
    }

    triggerResponseText = await triggerResponse.text(); // Read body for successful response
    let triggerData;
    try {
      triggerData = JSON.parse(triggerResponseText);
      snapshotId = triggerData.snapshot_id || triggerData.delivery_id;
    } catch (e) {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Could not parse Bright Data trigger response text as JSON. Text: ${triggerResponseText.substring(
          0,
          500
        )} Trying to extract snapshot_id manually.`
      );
      const idMatch = triggerResponseText.match(
        /"(?:snapshot_id|delivery_id)":"([^"]+)"/
      );
      if (idMatch && idMatch[1]) {
        snapshotId = idMatch[1];
      } else {
        logger.error(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Bright Data trigger response text not JSON and snapshot_id/delivery_id not found. Response: ${triggerResponseText.substring(
            0,
            1000
          )}`
        );
        throw new Error(
          "Bright Data trigger failed to return a job identifier from text response."
        );
      }
    }

    if (!snapshotId) {
      // This case should ideally be caught by the error above if idMatch also fails
      logger.error(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot/Delivery ID still null after parsing/regex attempts. Trigger Data (if parsed): ${JSON.stringify(
          triggerData
        )}`
      );
      throw new Error(
        "Bright Data trigger failed to provide a usable job identifier (snapshot_id/delivery_id)."
      );
    }

    logger.info(
      `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Bright Data job triggered successfully. Snapshot/Delivery ID: ${snapshotId}. Polling for completion...`
    );

    let attempts = 0;
    while (attempts < FB_MAX_POLLING_ATTEMPTS) {
      attempts++;
      await delay(FB_SNAPSHOT_POLLING_INTERVAL_MS);

      const statusUrl = `${BRIGHTDATA_API_BASE_URL}/snapshot/${snapshotId}`;
      logger.debug(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Polling snapshot status (Attempt ${attempts}/${FB_MAX_POLLING_ATTEMPTS}): ${statusUrl}`
      );

      const statusResponse = await fetch(statusUrl, {
        headers: { Authorization: `Bearer ${FB_API_KEY}` },
      });

      let statusResponseText = "";
      if (!statusResponse.ok) {
        try {
          statusResponseText = await statusResponse.text();
        } catch (e) {
          logger.warn(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Could not read error body from status response. Status: ${statusResponse.status}, SnapshotID: ${snapshotId}`
          );
          statusResponseText = `Failed to read error body. Status: ${statusResponse.status}`;
        }

        // Handle 202 Accepted as a valid "in progress" status
        if (statusResponse.status === 202) {
          logger.info(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot ${snapshotId} is still processing (202 Accepted). Continuing to poll.`
          );
          continue;
        }

        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Error polling snapshot ${snapshotId} status. Status: ${statusResponse.status}. URL: ${statusUrl}. Body: ${statusResponseText}. Continuing polling.`
        );
        continue;
      }

      statusResponseText = await statusResponse.text();
      let statusData;
      try {
        statusData = JSON.parse(statusResponseText);
      } catch (e) {
        // If JSON parsing fails, this might be the actual data dump
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] JSON parsing failed for snapshot ${snapshotId}. Error: ${
            (e as Error).message
          }. Response length: ${
            statusResponseText.length
          } bytes. Interpreting as direct data dump.`
        );

        // Process the direct data dump
        const itemsToProcessWithLLM = [
          {
            rawFacebookDump: statusResponseText,
            feedIdForProcessing: feedIdForLogging,
            userIdForProcessing: null,
            sourceCityNameForProcessing: "Facebook Group",
            sourceUrl: groupUrl,
            maxPostsToExtract: maxPostsToFetch,
            sourceType: ListingSource.facebook,
          },
        ];

        const processedListings: StandardizedListing[] =
          await batchProcessListings(
            itemsToProcessWithLLM,
            1,
            "system-cron",
            feedIdForLogging,
            "Facebook Group"
          );

        // Final data validation before return
        const validatedListings = validateFacebookListingsData(
          processedListings,
          groupUrl,
          feedIdForLogging
        );

        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Processed direct Facebook data dump via LLM. Extracted ${validatedListings.length} validated listings.`
        );
        return validatedListings.slice(
          0,
          maxPostsToFetch > 0 ? maxPostsToFetch : undefined
        );
      }

      logger.debug(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot ${snapshotId} status: ${
          statusData.status
        }, Details: ${JSON.stringify(statusData).substring(0, 300)}...`
      );

      // Primary status check for "ready" state
      if (statusData.status === "ready") {
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot ${snapshotId} is ready. Downloading data...`
        );

        // Make the actual request to download the data
        const downloadUrl = `${BRIGHTDATA_API_BASE_URL}/snapshot/${snapshotId}/?format=json`;
        const downloadResponse = await fetch(downloadUrl, {
          headers: { Authorization: `Bearer ${FB_API_KEY}` },
        });

        if (!downloadResponse.ok) {
          const errorText = await downloadResponse.text();
          logger.error(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Failed to download snapshot ${snapshotId}. Status: ${downloadResponse.status}. Error: ${errorText}`
          );
          throw new Error(
            `Failed to download snapshot data: ${downloadResponse.status} ${errorText}`
          );
        }

        const downloadedResponseText = await downloadResponse.text();
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Received raw text response from Bright Data download for snapshot ${snapshotId} (${downloadedResponseText.length} bytes)`
        );

        // Handle non-JSON responses gracefully
        let processableData = downloadedResponseText;
        try {
          // Try to parse as JSON first
          const parsedData = JSON.parse(downloadedResponseText);
          logger.debug(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Downloaded data is valid JSON with ${
              Array.isArray(parsedData) ? parsedData.length : "unknown"
            } items`
          );
        } catch (parseError) {
          logger.info(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Downloaded data is not JSON, treating as raw text dump. Parse error: ${
              (parseError as Error).message
            }`
          );
        }

        const itemsToProcessWithLLM = [
          {
            rawFacebookDump: processableData,
            feedIdForProcessing: feedIdForLogging,
            userIdForProcessing: null,
            sourceCityNameForProcessing: "Facebook Group",
            sourceUrl: groupUrl,
            maxPostsToExtract: maxPostsToFetch,
            sourceType: ListingSource.facebook,
          },
        ];

        const processedListings: StandardizedListing[] =
          await batchProcessListings(
            itemsToProcessWithLLM,
            1,
            "system-cron",
            feedIdForLogging,
            "Facebook Group"
          );

        // Final data validation before return
        const validatedListings = validateFacebookListingsData(
          processedListings,
          groupUrl,
          feedIdForLogging
        );

        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Processed Facebook dump via LLM. Extracted ${validatedListings.length} validated listings.`
        );
        return validatedListings.slice(
          0,
          maxPostsToFetch > 0 ? maxPostsToFetch : undefined
        );
      }
      // Backward compatibility for other success states
      else if (
        statusData.status === "completed" ||
        statusData.status === "done"
      ) {
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot ${snapshotId} is ready (legacy status: ${statusData.status}). Downloading data...`
        );

        // Make the actual request to download the data
        const downloadUrl = `${BRIGHTDATA_API_BASE_URL}/snapshot/${snapshotId}/?format=json`;
        const downloadResponse = await fetch(downloadUrl, {
          headers: { Authorization: `Bearer ${FB_API_KEY}` },
        });

        if (!downloadResponse.ok) {
          const errorText = await downloadResponse.text();
          logger.error(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Failed to download snapshot ${snapshotId}. Status: ${downloadResponse.status}. Error: ${errorText}`
          );
          throw new Error(
            `Failed to download snapshot data: ${downloadResponse.status} ${errorText}`
          );
        }

        const downloadedResponseText = await downloadResponse.text();
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Received raw text response from Bright Data download for snapshot ${snapshotId} (${downloadedResponseText.length} bytes)`
        );

        // Handle non-JSON responses gracefully
        let processableData = downloadedResponseText;
        try {
          // Try to parse as JSON first
          const parsedData = JSON.parse(downloadedResponseText);
          logger.debug(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Downloaded legacy data is valid JSON with ${
              Array.isArray(parsedData) ? parsedData.length : "unknown"
            } items`
          );
        } catch (parseError) {
          logger.info(
            `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Downloaded legacy data is not JSON, treating as raw text dump. Parse error: ${
              (parseError as Error).message
            }`
          );
        }

        const itemsToProcessWithLLM = [
          {
            rawFacebookDump: processableData,
            feedIdForProcessing: feedIdForLogging,
            userIdForProcessing: null,
            sourceCityNameForProcessing: "Facebook Group",
            sourceUrl: groupUrl,
            maxPostsToExtract: maxPostsToFetch,
            sourceType: ListingSource.facebook,
          },
        ];

        const processedListings: StandardizedListing[] =
          await batchProcessListings(
            itemsToProcessWithLLM,
            1,
            "system-cron",
            feedIdForLogging,
            "Facebook Group"
          );

        // Final data validation before return
        const validatedListings = validateFacebookListingsData(
          processedListings,
          groupUrl,
          feedIdForLogging
        );

        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Processed Facebook dump via LLM. Extracted ${validatedListings.length} validated listings.`
        );
        return validatedListings.slice(
          0,
          maxPostsToFetch > 0 ? maxPostsToFetch : undefined
        );
      }
      // Handle failure states
      else if (
        statusData.status === "failed" ||
        statusData.status === "error"
      ) {
        const errorDetails = JSON.stringify(
          statusData.error_details || statusData.errors || statusData
        );
        logger.error(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot ${snapshotId} collection failed or errored. Status: ${statusData.status}. Details: ${errorDetails}`
        );
        throw new Error(
          `Bright Data snapshot collection failed with status: ${statusData.status}. Details: ${errorDetails}`
        );
      }
      // Handle in-progress states
      else if (
        statusData.status === "running" ||
        statusData.status === "building"
      ) {
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot ${snapshotId} is still processing (${statusData.status}). Continuing to poll.`
        );
      }
      // Unknown status
      else {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Unknown status ${statusData.status} for snapshot ${snapshotId}. Continuing to poll.`
        );
      }
    }

    logger.error(
      `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Snapshot ${snapshotId} did not become ready after ${FB_MAX_POLLING_ATTEMPTS} attempts.`
    );
    throw new Error("Bright Data snapshot collection timed out.");
  } catch (error) {
    logger.error(
      `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Error in Bright Data Facebook scraping process for ${groupUrl} (Snapshot/Delivery ID: ${
        snapshotId || "N/A"
      }): ${(error as Error).message}`,
      { stack: (error as Error).stack, errorCause: (error as Error).cause }
    );
    throw error;
  }
  return [];
}

// Helper function to validate Facebook listings data integrity
function validateFacebookListingsData(
  listings: StandardizedListing[],
  groupUrl: string,
  feedIdForLogging: string
): StandardizedListing[] {
  const validatedListings: StandardizedListing[] = [];

  listings.forEach((listing, index) => {
    let isValid = true;
    const listingId = listing.sourceId || `listing_${index}`;

    // Ensure postUrl is present and valid
    if (!listing.postUrl || listing.postUrl.trim() === "") {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Missing postUrl for listing ${listingId}. Constructing from group URL.`
      );
      listing.postUrl = `${groupUrl}#post-${listingId}`;
    }

    // Ensure sourceId is present and valid
    if (!listing.sourceId || listing.sourceId.trim() === "") {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Missing sourceId for listing at index ${index}. Using postUrl as sourceId.`
      );
      listing.sourceId = listing.postUrl;
    }

    // Basic validation for required fields
    if (!listing.title || listing.title.trim() === "") {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Missing title for listing ${listingId}. Marking as invalid.`
      );
      isValid = false;
    }

    if (isValid) {
      validatedListings.push(listing);
      logger.debug(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Validated listing ${listingId}: postUrl="${listing.postUrl}", sourceId="${listing.sourceId}"`
      );
    } else {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Skipping invalid listing at index ${index}`
      );
    }
  });

  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}][Facebook] Validated ${validatedListings.length}/${listings.length} listings`
  );

  return validatedListings;
}

export async function scrapeAndProcessUrl(
  sourceUrl: string,
  feedId: string,
  userId: string,
  sourceRecordId: string,
  sourceCityName: string,
  feedSourceType: ListingSource,
  maxListingsToFetch: number = MAX_LISTINGS_PER_FULL_RUN
): Promise<StandardizedListing[]> {
  if (
    feedSourceType === ListingSource.craigslist &&
    !BRIGHTDATA_WEBSOCKET_URL
  ) {
    logger.error(
      `[ScrapingService][Feed:${feedId}] BrightData WebSocket URL (for Craigslist) is not configured. Cannot scrape.`
    );
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FAILED,
        initialScrapeMessage:
          "Scraping service not configured (BrightData URL for Craigslist missing).",
        initialScrapeEndedAt: new Date(),
      },
    });
    throw new Error("Craigslist scraping service is not configured.");
  }
  if (feedSourceType === ListingSource.facebook) {
    if (!FB_API_KEY) {
      logger.error(
        `[ScrapingService][Feed:${feedId}] FB_API_KEY (for BrightData Facebook) is not configured. Cannot scrape.`
      );
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.FAILED,
          initialScrapeMessage:
            "Facebook scraping service not configured (FB_API_KEY missing).",
          initialScrapeEndedAt: new Date(),
        },
      });
      throw new Error(
        "Facebook scraping service is not configured (API key missing)."
      );
    }
    if (!BRIGHTDATA_FACEBOOK_DATASET_ID) {
      logger.error(
        `[ScrapingService][Feed:${feedId}] BRIGHTDATA_FACEBOOK_DATASET_ID is not configured. Cannot scrape.`
      );
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.FAILED,
          initialScrapeMessage:
            "Facebook scraping service not configured (Dataset ID missing).",
          initialScrapeEndedAt: new Date(),
        },
      });
      throw new Error(
        "Facebook scraping service is not configured (Dataset ID missing)."
      );
    }
  }

  logger.info(
    `[ScrapingService][Feed:${feedId}] Initiating scrape for URL: ${sourceUrl} (Type: ${feedSourceType}), User: ${userId}, CityContext: ${sourceCityName}, MaxListings: ${maxListingsToFetch}`
  );

  let allProcessedListings: StandardizedListing[] = [];

  try {
    const isInitialScrape = await prisma.feed.findFirst({
      where: {
        id: feedId,
        initialScrapeStatus: { not: InitialScrapeStatus.COMPLETED },
      },
    });

    if (isInitialScrape) {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.FETCHING_LISTINGS,
          initialScrapeProgress: 10,
          initialScrapeMessage: "Gathering initial listings from source...",
        },
      });
    } else {
      await prisma.feed.update({
        where: { id: feedId },
        data: { scrapeStatus: ScrapeStatus.RUNNING },
      });
    }

    if (feedSourceType === ListingSource.craigslist) {
      const initialHtmlItems = await fetchAndParseHtmlSearchResults(
        sourceUrl,
        feedId,
        maxListingsToFetch
      );

      if (initialHtmlItems.length === 0) {
        logger.info(
          `[ScrapingService][Feed:${feedId}][Craigslist] No items found in the HTML search results page for ${sourceUrl}.`
        );
        if (isInitialScrape) {
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              initialScrapeStatus: InitialScrapeStatus.COMPLETED,
              initialScrapeProgress: 100,
              initialScrapeMessage: "No listings found at the source URL.",
              initialScrapeEndedAt: new Date(),
              scrapeStatus: ScrapeStatus.IDLE,
              lastScrapedAt: new Date(),
            },
          });
        } else {
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              scrapeStatus: ScrapeStatus.IDLE,
              lastScrapedAt: new Date(),
              lastScrapeError: "No new listings found.",
            },
          });
        }
        return [];
      }

      const totalInitialItems = initialHtmlItems.length;
      let detailScrapedCount = 0;
      if (isInitialScrape) {
        await prisma.feed.update({
          where: { id: feedId },
          data: {
            initialScrapeProgress: 20,
            initialScrapeMessage: `Found ${totalInitialItems} potential Craigslist listings. Fetching details...`,
          },
        });
      }

      const limitDetailScraping = simplePLimit(CONCURRENT_DETAIL_FETCHES);
      const detailScrapingPromises = initialHtmlItems.map((htmlItem, index) =>
        limitDetailScraping(async () => {
          const detail = await scrapeDetailPageWithNewSession(
            { post_url: htmlItem.post_url, title: htmlItem.title },
            feedId
          );
          if (isInitialScrape) {
            detailScrapedCount++;
            const progress =
              20 + Math.floor((detailScrapedCount / totalInitialItems) * 30);
            if (
              index % Math.max(1, Math.floor(totalInitialItems / 10)) === 0 ||
              detailScrapedCount === totalInitialItems
            ) {
              await prisma.feed.update({
                where: { id: feedId },
                data: {
                  initialScrapeProgress: progress,
                  initialScrapeMessage: `Fetched details for ${detailScrapedCount}/${totalInitialItems} listings...`,
                },
              });
            }
          }
          return detail;
        })
      );
      const scrapedDetails = await Promise.all(detailScrapingPromises);
      logger.info(
        `[ScrapingService][Feed:${feedId}][Craigslist] Finished scraping ${scrapedDetails.length} detail pages.`
      );

      // Create a mapping of original images by post_url to reattach after processing
      const originalImagesByUrl = new Map<string, string[]>();

      const successfullyScrapedCLItems = initialHtmlItems.map((htmlItem) => {
        const detail = scrapedDetails.find(
          (d) => d.post_url === htmlItem.post_url
        );
        // Combine images from search page and detail page
        const combinedImages = new Set<string>([
          ...(htmlItem.searchPageImages || []),
        ]);
        if (detail?.scrapedSuccessfully && detail.detailPageImages) {
          detail.detailPageImages.forEach((img) => combinedImages.add(img));
        }

        // Convert to array and deduplicate to keep only highest resolution versions
        const allImages = deduplicateImages(Array.from(combinedImages));
        logger.debug(
          `[ScrapingService][Feed:${feedId}] Deduplicated images for ${
            htmlItem.post_url
          }: ${allImages.length} unique images (from ${
            Array.from(combinedImages).length
          } total)`
        );

        // Store original images for reattachment later
        if (allImages.length > 0) {
          originalImagesByUrl.set(htmlItem.post_url, allImages);
          logger.debug(
            `[ScrapingService][Feed:${feedId}] Saved ${allImages.length} images for post-processing reattachment: ${htmlItem.post_url}`
          );
        }

        return {
          id: htmlItem.id,
          url: htmlItem.post_url,
          post_url: htmlItem.post_url,
          title: htmlItem.title,
          description: detail?.scrapedSuccessfully
            ? detail.rawHtmlDescription ||
              detail.rawTextDescription ||
              htmlItem.initialDescription ||
              ""
            : htmlItem.initialDescription || "",
          price: htmlItem.priceStr || "",
          location: htmlItem.locationText || "",
          // Don't send images to LLM processing to save tokens and avoid data loss
          images: [],
          post_time_iso_scraped:
            detail?.extractedPostTime || htmlItem.postDateISO,
          post_time_text_scraped:
            detail?.extractedPostTimeText || htmlItem.scrapedPostDateText,
          updated_time_text_scraped: detail?.extractedUpdatedTimeText,
          available_date_hint_scraped: detail?.extractedAvailableDateText,
          jsonDataFromDetail: detail?.jsonDataFromDetail,
          scrapedSuccessfully: detail?.scrapedSuccessfully || false,
          initialDescription: htmlItem.initialDescription,
          feedIdForProcessing: feedId,
          userIdForProcessing: userId,
          sourceCityNameForProcessing: sourceCityName,
        };
      });

      if (successfullyScrapedCLItems.length > 0) {
        allProcessedListings = await batchProcessListings(
          successfullyScrapedCLItems,
          CONCURRENT_LLM_CALLS,
          userId,
          feedId,
          sourceCityName
        );

        // Reattach original images to processed listings
        const finalProcessedListings = allProcessedListings.map((listing) => {
          const originalImages = originalImagesByUrl.get(listing.postUrl);
          if (originalImages && originalImages.length > 0) {
            // Apply deduplication to ensure only highest resolution images are kept
            const dedupedImages = deduplicateImages(originalImages);
            logger.debug(
              `[ScrapingService][Feed:${feedId}] Reattaching ${dedupedImages.length} deduplicated images to listing: ${listing.postUrl} (from ${originalImages.length} original)`
            );
            return {
              ...listing,
              images: dedupedImages,
            };
          }
          return listing;
        });
        allProcessedListings = finalProcessedListings;
      }
    } else if (feedSourceType === ListingSource.facebook) {
      let standardizedListingsFromFacebook: StandardizedListing[] =
        await scrapeFacebookGroupViaBrightData(
          sourceUrl,
          feedId,
          maxListingsToFetch
        );

      // Apply image deduplication to Facebook listings too
      if (standardizedListingsFromFacebook.length > 0) {
        standardizedListingsFromFacebook = standardizedListingsFromFacebook.map(
          (listing) => {
            if (listing.images && listing.images.length > 1) {
              const dedupedImages = deduplicateImages(listing.images);
              logger.debug(
                `[ScrapingService][Feed:${feedId}][Facebook] Deduplicated images for ${listing.postUrl}: ${dedupedImages.length} unique images (from ${listing.images.length} total)`
              );
              return {
                ...listing,
                images: dedupedImages,
              };
            }
            return listing;
          }
        );
        logger.info(
          `[ScrapingService][Feed:${feedId}][Facebook] Applied image deduplication to ${standardizedListingsFromFacebook.length} Facebook listings`
        );
      }

      if (standardizedListingsFromFacebook.length === 0) {
        logger.info(
          `[ScrapingService][Feed:${feedId}][Facebook] No posts found from Bright Data for group ${sourceUrl}.`
        );
        if (isInitialScrape) {
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              initialScrapeStatus: InitialScrapeStatus.COMPLETED,
              initialScrapeProgress: 100,
              initialScrapeMessage:
                "No Facebook posts found at the source URL.",
              initialScrapeEndedAt: new Date(),
              scrapeStatus: ScrapeStatus.IDLE,
              lastScrapedAt: new Date(),
            },
          });
        } else {
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              scrapeStatus: ScrapeStatus.IDLE,
              lastScrapedAt: new Date(),
              lastScrapeError: "No new Facebook posts found.",
            },
          });
        }
        return [];
      }
      if (isInitialScrape) {
        await prisma.feed.update({
          where: { id: feedId },
          data: {
            initialScrapeStatus: InitialScrapeStatus.PROCESSING_LISTINGS,
            initialScrapeProgress: 75,
            initialScrapeMessage: `AI processing complete. Found ${standardizedListingsFromFacebook.length} listings.`,
          },
        });
      }
      allProcessedListings = standardizedListingsFromFacebook;
    } else {
      logger.warn(
        `[ScrapingService][Feed:${feedId}] Unsupported feed source type: ${feedSourceType}`
      );
      if (isInitialScrape) {
        await prisma.feed.update({
          where: { id: feedId },
          data: {
            initialScrapeStatus: InitialScrapeStatus.FAILED,
            initialScrapeMessage: `Unsupported feed source type: ${feedSourceType}`,
            initialScrapeEndedAt: new Date(),
          },
        });
      }
      return [];
    }

    if (allProcessedListings.length > 0) {
      if (isInitialScrape) {
        await prisma.feed.update({
          where: { id: feedId },
          data: {
            initialScrapeStatus: InitialScrapeStatus.SAVING_LISTINGS,
            initialScrapeProgress: 80,
            initialScrapeMessage: `Saving ${allProcessedListings.length} listings to database...`,
          },
        });
      }

      // Apply global deduplication before filtering
      logger.info(
        `[ScrapingService][Feed:${feedId}] Applying global deduplication to ${allProcessedListings.length} listings`
      );
      const deduplicatedListings = await checkForGlobalDuplicates(
        allProcessedListings,
        feedSourceType
      );

      // Debug logs to inspect the image data before filtering
      logger.debug(
        `[ScrapingService][Feed:${feedId}] Inspecting images in ${deduplicatedListings.length} deduplicated listings before filtering`
      );

      for (let i = 0; i < Math.min(3, deduplicatedListings.length); i++) {
        const listing = deduplicatedListings[i];
        logger.debug(
          `[ScrapingService][Feed:${feedId}] Listing ${
            i + 1
          } images: ${JSON.stringify({
            hasImagesProperty: listing.hasOwnProperty("images"),
            imagesValue: listing.images,
            isArray: Array.isArray(listing.images),
            length: listing.images ? listing.images.length : 0,
            title: listing.title,
            postUrl: listing.postUrl,
          })}`
        );
      }

      // Filter out listings without images
      const listingsWithImages = deduplicatedListings.filter(
        (listing) =>
          listing.images &&
          Array.isArray(listing.images) &&
          listing.images.length > 0
      );

      logger.info(
        `[ScrapingService][Feed:${feedId}] Filtered for images: ${listingsWithImages.length} of ${deduplicatedListings.length} deduplicated listings have images.`
      );

      if (listingsWithImages.length === 0) {
        logger.info(
          `[ScrapingService][Feed:${feedId}] No listings with images found after processing.`
        );
        if (isInitialScrape) {
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              initialScrapeStatus: InitialScrapeStatus.COMPLETED,
              initialScrapeProgress: 100,
              initialScrapeMessage: "No listings with images found.",
              initialScrapeEndedAt: new Date(),
              scrapeStatus: ScrapeStatus.IDLE,
              lastScrapedAt: new Date(),
            },
          });
        } else {
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              scrapeStatus: ScrapeStatus.IDLE,
              lastScrapedAt: new Date(),
              lastScrapeError: "No listings with images found.",
            },
          });
        }
        return [];
      }

      const savedToListingsDb: Prisma.ListingCreateManyInput[] = [];
      for (const [index, standardizedListing] of listingsWithImages.entries()) {
        // Generate deterministic source ID
        let sId: string | undefined = standardizedListing.sourceId;

        if (!sId && standardizedListing.postUrl) {
          // Extract ID from normalized URL
          const normalizedUrl = normalizeUrl(standardizedListing.postUrl);
          const extractedId = normalizedUrl
            .split("/")
            .pop()
            ?.replace(".html", "");
          if (extractedId) {
            sId = extractedId;
          }
        }

        if (!sId) {
          // Create deterministic hash from listing content (no timestamp)
          const contentForHash = [
            standardizedListing.title || "",
            standardizedListing.postUrl || "",
            standardizedListing.price?.toString() || "",
            standardizedListing.address?.city || "",
            standardizedListing.address?.street || "",
          ].join("|");

          sId = crypto.createHash("md5").update(contentForHash).digest("hex");
        }

        const casava_id =
          standardizedListing.casavaId ||
          `${
            feedSourceType === ListingSource.facebook ? "fb" : "cl"
          }-${sourceCityName.replace(/\s+/g, "-").toLowerCase()}-${sId}`;

        const listingDataForDb: Prisma.ListingCreateManyInput = {
          casavaId: casava_id,
          sourceId: sId,
          title: standardizedListing.title || "Untitled Listing",
          description:
            standardizedListing.description || "No description provided.",
          price: (() => {
            const price = standardizedListing.price;
            if (typeof price === "number" && !isNaN(price) && isFinite(price)) {
              return Math.max(0, price); // Ensure non-negative
            }
            if (typeof price === "string") {
              const parsed = parseFloat(price);
              return !isNaN(parsed) && isFinite(parsed) ? Math.max(0, parsed) : 0;
            }
            return 0;
          })(),
          availableFrom: (() => {
            if (!standardizedListing.availableFrom) {
              return new Date();
            }
            try {
              const date = new Date(standardizedListing.availableFrom);
              return isNaN(date.getTime()) ? new Date() : date;
            } catch (e) {
              return new Date();
            }
          })(),
          availableTo: (() => {
            if (!standardizedListing.availableTo) {
              return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            }
            try {
              const date = new Date(standardizedListing.availableTo);
              return isNaN(date.getTime()) 
                ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) 
                : date;
            } catch (e) {
              return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            }
          })(),
          rooms:
            typeof standardizedListing.rooms === "number"
              ? standardizedListing.rooms
              : 1,
          bathrooms: (() => {
            const bathrooms = standardizedListing.bathrooms;
            if (typeof bathrooms === "number" && !isNaN(bathrooms) && isFinite(bathrooms)) {
              return Math.max(0.5, bathrooms); // Minimum 0.5 bathrooms
            }
            if (typeof bathrooms === "string") {
              const parsed = parseFloat(bathrooms);
              return !isNaN(parsed) && isFinite(parsed) ? Math.max(0.5, parsed) : 1;
            }
            return 1;
          })(),
          amenities: standardizedListing.amenities || [],
          contactMethod:
            (standardizedListing.contactMethod as ContactMethod) ||
            ContactMethod.OTHER,
          addressStreet: standardizedListing.address?.street || "Not specified",
          addressCity: standardizedListing.address?.city || sourceCityName,
          addressState: standardizedListing.address?.state || "N/A",
          addressPostalCode: (() => {
            const postalCode = standardizedListing.address?.postalCode;
            if (typeof postalCode === "number" && !isNaN(postalCode)) {
              return Math.floor(postalCode); // Ensure it's an integer
            }
            if (typeof postalCode === "string") {
              const parsed = parseInt(postalCode, 10);
              return !isNaN(parsed) ? parsed : 0;
            }
            return 0;
          })(),
          addressCountry: standardizedListing.address?.country || "USA",
          images: standardizedListing.images || [],
          parking: standardizedListing.parking || false,
          genderPreference: standardizedListing.genderPreference || "N/A",
          postTime: (() => {
            if (!standardizedListing.postTime) {
              return new Date().toISOString();
            }
            try {
              const date = new Date(standardizedListing.postTime);
              if (isNaN(date.getTime())) {
                return new Date().toISOString();
              }
              return date.toISOString();
            } catch (e) {
              return new Date().toISOString();
            }
          })(),
          postUrl: standardizedListing.postUrl,
          source: feedSourceType,
          intent:
            (standardizedListing.intent as ListingIntent) ||
            ListingIntent.OFFERING,
          feedId: feedId,
          userId: userId,
        };
        savedToListingsDb.push(listingDataForDb);

        if (isInitialScrape) {
          const progress =
            80 + Math.floor(((index + 1) / allProcessedListings.length) * 20);
          if (
            index % Math.max(1, Math.floor(allProcessedListings.length / 5)) ===
              0 ||
            index + 1 === allProcessedListings.length
          ) {
            await prisma.feed.update({
              where: { id: feedId },
              data: {
                initialScrapeProgress: progress,
                initialScrapeMessage: `Saved ${index + 1}/${
                  allProcessedListings.length
                } listings...`,
              },
            });
          }
        }
      }

      if (savedToListingsDb.length > 0) {
        // Validate data before insertion
        const validData = savedToListingsDb.filter((listing, index) => {
          try {
            // Check for required fields
            if (!listing.casavaId || !listing.sourceId || !listing.title || !listing.postUrl) {
              logger.error(`[ScrapingService][Feed:${feedId}] Invalid listing at index ${index}: missing required fields`, {
                casavaId: listing.casavaId,
                sourceId: listing.sourceId,
                title: listing.title,
                postUrl: listing.postUrl
              });
              return false;
            }
            
            // Validate data types
            if (typeof listing.price !== "number" || !isFinite(listing.price)) {
              logger.error(`[ScrapingService][Feed:${feedId}] Invalid price for listing ${listing.casavaId}: ${listing.price}`);
              return false;
            }
            
            if (typeof listing.addressPostalCode !== "number" || !isFinite(listing.addressPostalCode)) {
              logger.error(`[ScrapingService][Feed:${feedId}] Invalid postal code for listing ${listing.casavaId}: ${listing.addressPostalCode}`);
              return false;
            }
            
            return true;
          } catch (error) {
            logger.error(`[ScrapingService][Feed:${feedId}] Error validating listing at index ${index}:`, error);
            return false;
          }
        });
        
        if (validData.length > 0) {
          try {
            await prisma.listing.createMany({
              data: validData,
              skipDuplicates: true,
            });
            logger.info(
              `[ScrapingService][Feed:${feedId}] Batch saved ${validData.length}/${savedToListingsDb.length} valid listings to the database.`
            );
          } catch (dbError) {
            logger.error(`[ScrapingService][Feed:${feedId}] Database error during createMany:`, {
              error: dbError instanceof Error ? dbError.message : dbError,
              dataCount: validData.length,
              sampleData: validData.slice(0, 2) // Log first 2 items for debugging
            });
            throw dbError;
          }
        } else {
          logger.error(`[ScrapingService][Feed:${feedId}] No valid listings to save after validation. Original count: ${savedToListingsDb.length}`);
        }
      }
    }

    if (isInitialScrape) {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.COMPLETED,
          initialScrapeProgress: 100,
          initialScrapeMessage: `Initial scrape completed. ${allProcessedListings.length} listings processed.`,
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
          lastScrapedAt: new Date(),
        },
      });
    } else {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          scrapeStatus: ScrapeStatus.IDLE,
          lastScrapedAt: new Date(),
          lastScrapeError: null,
        },
      });
    }

    return allProcessedListings;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown scraping error";
    logger.error(
      `[ScrapingService][Feed:${feedId}] Error in scrapeAndProcessUrl for ${sourceUrl} (Type: ${feedSourceType}): ${errorMessage}`,
      { stack: (error as Error).stack }
    );
    const isInitialScrape = await prisma.feed.findFirst({
      where: {
        id: feedId,
        initialScrapeStatus: { not: InitialScrapeStatus.COMPLETED },
      },
    });
    if (isInitialScrape) {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.FAILED,
          initialScrapeMessage: `Scraping failed: ${errorMessage.substring(
            0,
            250
          )}`,
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
        },
      });
    } else {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          scrapeStatus: ScrapeStatus.FAILED,
          lastScrapeError: `Scraping failed: ${errorMessage.substring(0, 250)}`,
          lastScrapedAt: new Date(),
        },
      });
    }
    throw error;
  }
}

export async function fetchLatestListingIdentifiersFromFeed(
  feed: PrismaFeed & { source: PrismaSource },
  maxItemsToCheck: number = MAX_ITEMS_FOR_CHANGE_CHECK
): Promise<string[]> {
  logger.info(
    `[ScrapingService] Fetching latest listing identifiers for feed: ${feed.name} (ID: ${feed.id}), Type: ${feed.source.type}, URL: ${feed.url}, MaxItems: ${maxItemsToCheck}`
  );
  try {
    if (feed.source.type === ListingSource.craigslist) {
      if (!BRIGHTDATA_WEBSOCKET_URL)
        throw new Error(
          "BrightData WebSocket URL for Craigslist not configured."
        );
      const rawItems = await fetchAndParseHtmlSearchResults(
        feed.url,
        feed.id,
        maxItemsToCheck
      );
      const identifiers = rawItems
        .map((item) => normalizeUrl(item.post_url || item.id))
        .filter((id): id is string => !!id);
      logger.info(
        `[ScrapingService][Craigslist] Found ${identifiers.length} identifiers for feed ${feed.id}`
      );
      return identifiers;
    } else if (feed.source.type === ListingSource.facebook) {
      if (!FB_API_KEY)
        throw new Error("FB_API_KEY for BrightData Facebook not configured.");
      if (!BRIGHTDATA_FACEBOOK_DATASET_ID)
        throw new Error("BrightData Facebook Dataset ID not configured.");

      const fbStandardizedListings: StandardizedListing[] =
        await scrapeFacebookGroupViaBrightData(
          feed.url,
          feed.id,
          maxItemsToCheck
        );
      const identifiers = fbStandardizedListings
        .map((listing) => listing.postUrl || listing.sourceId)
        .filter((id): id is string => !!id && id.trim() !== "");
      logger.info(
        `[ScrapingService][Facebook] Found ${identifiers.length} identifiers from standardized listings for feed ${feed.id} (URL: ${feed.url})`
      );
      return identifiers;
    } else {
      logger.warn(
        `[ScrapingService] Unsupported source type ${feed.source.type} for feed ${feed.id}`
      );
      return [];
    }
  } catch (error) {
    logger.error(
      `[ScrapingService] Error fetching latest listing identifiers for feed ${
        feed.id
      } (Type: ${feed.source.type}): ${(error as Error).message}`
    );
    return [];
  }
}
