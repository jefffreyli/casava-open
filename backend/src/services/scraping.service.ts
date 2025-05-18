// THIS IS THE BETTTER FILE
import puppeteer, { Browser, Page } from "puppeteer";
import * as cheerio from "cheerio";
import { StandardizedListing } from "../types/listing.types.js"; 
import { processListingsBatchWithOpenAI } from "./processing.service.js";
import { simplePLimit } from "../utils/simplePLimit.js"; 
import logger from "../utils/logger.js"; 

const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;

// Parameters
const SEARCH_PAGE_FETCH_TIMEOUT_MS = 90000; // 90 seconds
const DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000; // 75 seconds
const DETAIL_PAGE_FETCH_DELAY_MS = 1000; // 1 second delay before starting detail page fetches
const CONCURRENT_DETAIL_FETCHES = 3; // Max 3 detail pages at once
const MAX_RETRIES_PER_PAGE = 2; // Max 2 retries for a failed page fetch
const RETRY_DELAY_MS = 3000; // 3 seconds base delay for retries
const CONCURRENT_OPENAI_CALLS = 3; // Max 3 concurrent calls to OpenAI

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetches and parses the HTML search results page (e.g., Craigslist search)
 */
async function fetchAndParseHtmlSearchResults(
  searchPageUrl: string,
  feedIdForLogging: string // Added for logging context
): Promise<any[]> {
  let browser: Browser | null = null;
  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}] Fetching HTML search results from: ${searchPageUrl}`
  );

  try {
    if (!BRIGHTDATA_WEBSOCKET_URL) {
      throw new Error(
        "BrightData WebSocket URL (BRIGHTDATA_SCRAPING_BROWSER_URL) is not configured."
      );
    }
    browser = await puppeteer.connect({
      browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
      defaultViewport: null, // Use default viewport
    });
    const page: Page = await browser.newPage();
    // Note: We cannot set custom headers with BrightData's WebSocket endpoint
    // as it's not allowed by their protocol. Browser settings should be configured
    // through BrightData's dashboard or API instead.

    const response = await page.goto(searchPageUrl, {
      waitUntil: "networkidle0", // Wait until network is idle
      timeout: SEARCH_PAGE_FETCH_TIMEOUT_MS,
    });

    if (!response || !response.ok()) {
      throw new Error(
        `Failed to load search page ${searchPageUrl}, status: ${response?.status()}`
      );
    }

    const htmlContent = await page.content();
    await page.close(); // Close page after getting content
    await browser.disconnect(); // Disconnect browser session

    const $ = cheerio.load(htmlContent);
    const items: any[] = [];

    let listingElements = $("li.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("div.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("li.cl-static-search-result");
    if (listingElements.length === 0)
      listingElements = $(".result-row, .gallery-card, .posting-result");

    logger.info(
      `[ScrapingService][Feed:${feedIdForLogging}] Found ${listingElements.length} potential listings from HTML search page.`
    );

    listingElements.each((_idx, el) => {
      const $el = $(el);
      let title = "";
      let post_url: string | undefined = undefined;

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

      if (!title || !post_url) {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Skipping item due to missing title or URL.`
        );
        return;
      }

      if (post_url && !post_url.startsWith("http")) {
        try {
          post_url = new URL(post_url, searchPageUrl).toString();
        } catch (e) {
          logger.warn(
            `[ScrapingService][Feed:${feedIdForLogging}] Invalid relative URL found: ${post_url}. Skipping.`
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
      const postDateISO =
        $el
          .find("time[datetime], .meta-date, .cl-timestamp")
          .attr("datetime") ||
        $el.find(".meta-date, .cl-timestamp, time").text().trim() ||
        new Date().toISOString();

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

      items.push({
        title,
        post_url,
        initialDescription:
          $el.find(".posting-body .ilia-reset-font").text().trim() || "",
        postDateISO: postDateISO
          ? new Date(postDateISO).toISOString()
          : new Date().toISOString(),
        priceStr,
        locationText,
        searchPageImages,
      });
    });

    logger.info(
      `[ScrapingService][Feed:${feedIdForLogging}] Successfully parsed ${items.length} items from HTML search results.`
    );
    return items;
  } catch (error) {
    logger.error(
      `[ScrapingService][Feed:${feedIdForLogging}] Error fetching or parsing HTML search results from ${searchPageUrl}: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    if (browser && browser.isConnected()) {
      try {
        await browser.disconnect();
      } catch (e) {
        /* ignore disconnect error */
      }
    }
    throw error; // Re-throw to be caught by calling function
  }
}

/**
 * Scrapes a single listing's detail page in a new, isolated browser session.
 */
async function scrapeDetailPageWithNewSession(
  itemData: { post_url: string; title: string },
  feedIdForLogging: string // Added for logging context
): Promise<{
  post_url: string;
  rawHtmlDescription: string;
  rawTextDescription: string;
  detailPageImages: string[];
  jsonDataFromDetail: any;
  scrapedSuccessfully: boolean;
}> {
  let browser: Browser | null = null;
  let success = false;
  let rawHtmlDescription = "";
  let rawTextDescription = "";
  let detailPageImages: string[] = [];
  let jsonDataFromDetail: any = null;

  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}] Detail page SCRAPE (new session) for: ${itemData.post_url}`
  );

  for (let attempt = 1; attempt <= MAX_RETRIES_PER_PAGE; attempt++) {
    try {
      if (!BRIGHTDATA_WEBSOCKET_URL) {
        throw new Error(
          "BrightData WebSocket URL (BRIGHTDATA_SCRAPING_BROWSER_URL) is not configured."
        );
      }
      browser = await puppeteer.connect({
        browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
        defaultViewport: null,
      });
      const page: Page = await browser.newPage();
      // Note: We cannot set custom headers with BrightData's WebSocket endpoint
      // as it's not allowed by their protocol. Browser settings should be configured
      // through BrightData's dashboard or API instead.

      logger.info(
        `[ScrapingService][Feed:${feedIdForLogging}] Navigating to ${itemData.post_url} (Attempt ${attempt})`
      );
      const detailRes = await page.goto(itemData.post_url, {
        waitUntil: "domcontentloaded", // Wait for DOM content to be loaded
        timeout: DETAIL_PAGE_FETCH_TIMEOUT_MS,
      });

      if (detailRes && detailRes.ok()) {
        const detailHtml = await page.content();
        const $d = cheerio.load(detailHtml);

        const ldJsonScript = $d('script[type="application/ld+json"]').html();
        if (ldJsonScript) {
          try {
            jsonDataFromDetail = JSON.parse(ldJsonScript);
          } catch (e) {
            logger.warn(
              `[ScrapingService][Feed:${feedIdForLogging}] Error parsing JSON-LD from ${itemData.post_url}: ${(e as Error).message}`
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
            `[ScrapingService][Feed:${feedIdForLogging}] #postingbody not found on ${itemData.post_url}. Trying body.`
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

        // Image extraction logic (remains similar to your V6)
        // Script images
        $d("script").each((_i, el) => {
          const scriptContent = $d(el).html();
          if (scriptContent && scriptContent.includes("var imgList =")) {
            try {
              const match = scriptContent.match(/var imgList\s*=\s*(\[.*?\]);/);
              if (match && match[1]) {
                const parsedImgList = JSON.parse(match[1]);
                if (Array.isArray(parsedImgList)) {
                  parsedImgList.forEach((imgEntry: any) => {
                    if (imgEntry && typeof imgEntry.url === "string") {
                      let resolvedUrl = imgEntry.url;
                      if (
                        !resolvedUrl.startsWith("http") &&
                        !resolvedUrl.startsWith("data:")
                      ) {
                        try {
                          resolvedUrl = new URL(
                            resolvedUrl,
                            itemData.post_url
                          ).toString();
                        } catch (urlError) {
                          logger.warn(
                            `[ScrapingService][Feed:${feedIdForLogging}] Invalid relative image URL in imgList: ${imgEntry.url} from ${itemData.post_url}`
                          );
                          return;
                        }
                      }
                      if (
                        (resolvedUrl.startsWith("http") ||
                          resolvedUrl.startsWith("data:image")) &&
                        !detailPageImages.includes(resolvedUrl)
                      ) {
                        detailPageImages.push(resolvedUrl);
                      }
                    }
                  });
                }
              }
            } catch (scriptParseError) {
              logger.warn(
                `[ScrapingService][Feed:${feedIdForLogging}] Error parsing imgList script from ${itemData.post_url}: ${(scriptParseError as Error).message}`
              );
            }
          }
        });
        // HTML element images
        $d(
          ".gallery img, .swipe img, .carousel img, .slider-image img, #imagecol img, .userbody img, figure.iw img, .slide img, .swipe-wrap .slide img, #thumbs a.thumb, .gallerynav a, #postingbody img, [data-imgsrc], [data-src], [data-thumb]"
        ).each((_idx, imgEl) => {
          const $img = $d(imgEl);
          let imgSrc =
            $img.attr("src") ||
            $img.attr("data-src") ||
            $img.attr("data-imgsrc") ||
            $img.attr("data-thumb");
          if (
            $img.is("a") &&
            ($img.attr("href")?.match(/\.(jpeg|jpg|gif|png)$/i) ||
              $img.find("img").length > 0)
          ) {
            imgSrc =
              $img.attr("href") ||
              imgSrc ||
              $img.find("img").attr("src") ||
              $img.find("img").attr("data-src");
          }
          if (imgSrc && imgSrc.startsWith("url("))
            imgSrc = imgSrc.replace(/^url\(['"]?/, "").replace(/['"]?\)$/, "");
          if (
            imgSrc &&
            !imgSrc.startsWith("//") &&
            !imgSrc.startsWith("http") &&
            !imgSrc.startsWith("data:")
          ) {
            try {
              imgSrc = new URL(imgSrc, itemData.post_url).toString();
            } catch (e) {
              logger.warn(
                `[ScrapingService][Feed:${feedIdForLogging}] Invalid relative image URL in img tag: ${imgSrc} from ${itemData.post_url}`
              );
              imgSrc = undefined;
            }
          } else if (imgSrc && imgSrc.startsWith("//")) {
            try {
              const base = new URL(itemData.post_url);
              imgSrc = `${base.protocol}${imgSrc}`;
            } catch (e) {
              imgSrc = undefined;
            }
          }
          if (
            imgSrc &&
            (imgSrc.startsWith("data:image") || imgSrc.startsWith("http")) &&
            !detailPageImages.includes(imgSrc)
          ) {
            detailPageImages.push(imgSrc);
          }
        });

        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}] Found ${detailPageImages.length} images for ${itemData.post_url}.`
        );
        success = true;
        break; // Successfully scraped
      } else {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Failed to load ${itemData.post_url} (Attempt ${attempt}), status: ${detailRes?.status()}`
        );
      }
    } catch (err: any) {
      logger.error(
        `[ScrapingService][Feed:${feedIdForLogging}] Error scraping ${itemData.post_url} (Attempt ${attempt}): ${err.message}`,
        { stack: err.stack }
      );
      if (attempt === MAX_RETRIES_PER_PAGE) {
        logger.error(
          `[ScrapingService][Feed:${feedIdForLogging}] Max retries reached for ${itemData.post_url}. This item will lack detailed description/images.`
        );
      } else {
        await delay(RETRY_DELAY_MS * attempt); // Exponential backoff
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
          logger.error(
            `[ScrapingService][Feed:${feedIdForLogging}] Error disconnecting browser for ${itemData.post_url}: ${(e as Error).message}`
          );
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
  };
}

/**
 * Scrapes a Craigslist URL, processes listings, and returns standardized data.
 * This is intended to be called ONCE when a new feed is created.
 */
export async function scrapeAndProcessUrl(
  sourceUrl: string, // The Craigslist search URL
  feedId: string, // The ID of the Feed being created
  userId: string // The ID of the user creating the feed
): Promise<StandardizedListing[]> {
  if (!BRIGHTDATA_WEBSOCKET_URL) {
    logger.error(
      "[ScrapingService] BrightData WebSocket URL is not configured. Cannot scrape."
    );
    throw new Error("Scraping service is not configured.");
  }

  logger.info(
    `[ScrapingService][Feed:${feedId}] Initiating scrape for URL: ${sourceUrl}, User: ${userId}`
  );
  const limitDetailScraping = simplePLimit(CONCURRENT_DETAIL_FETCHES);

  try {
    // Step 1: Fetch and parse HTML search results page
    const initialHtmlItems = await fetchAndParseHtmlSearchResults(
      sourceUrl,
      feedId
    );

    if (initialHtmlItems.length === 0) {
      logger.info(
        `[ScrapingService][Feed:${feedId}] No items found in the HTML search results page for ${sourceUrl}.`
      );
      return []; // Return empty if no items initially found
    }

    // Optional delay before hammering detail pages
    await delay(DETAIL_PAGE_FETCH_DELAY_MS);

    // Step 2: Scrape detail pages concurrently
    const detailScrapingPromises = initialHtmlItems.map((htmlItem) =>
      limitDetailScraping(async () => {
        return scrapeDetailPageWithNewSession(
          {
            post_url: htmlItem.post_url,
            title: htmlItem.title,
          },
          feedId
        );
      })
    );
    const scrapedDetails = await Promise.all(detailScrapingPromises);
    logger.info(
      `[ScrapingService][Feed:${feedId}] Finished scraping ${scrapedDetails.length} detail pages.`
    );

    // Step 3: Prepare data for OpenAI processing
    const listingsForOpenAIProcessing = initialHtmlItems.map((htmlItem) => {
      const detail = scrapedDetails.find(
        (d) => d.post_url === htmlItem.post_url
      );
      const combinedImages = new Set<string>([
        ...(htmlItem.searchPageImages || []),
      ]);
      if (detail?.scrapedSuccessfully && detail.detailPageImages) {
        detail.detailPageImages.forEach((img) => combinedImages.add(img));
      }

      return {
        // Fields expected by processListingsBatchWithOpenAI
        id: htmlItem.post_url, // Use post_url as a unique identifier for this stage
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
        images: Array.from(combinedImages),
        post_time: htmlItem.postDateISO,
        jsonDataFromDetail: detail?.jsonDataFromDetail,
        scrapedSuccessfully: detail?.scrapedSuccessfully || false,
        initialDescription: htmlItem.initialDescription,
        // Pass feedId and userId for context if OpenAI needs it or for downstream use
        feedIdForProcessing: feedId,
        userIdForProcessing: userId,
      };
    });

    const successfullyProcessedForOpenAI = listingsForOpenAIProcessing.filter(
      (item: {
        scrapedSuccessfully: boolean;
        initialDescription?: string;
        images: string[];
      }) =>
        item.scrapedSuccessfully ||
        item.initialDescription ||
        item.images.length > 0
    );

    logger.info(
      `[ScrapingService][Feed:${feedId}] ${successfullyProcessedForOpenAI.length} listings prepared for OpenAI processing.`
    );

    // Step 4: Process with OpenAI
    // Note: processListingsBatchWithOpenAI is in processing.service.ts
    // It needs to return StandardizedListing[]
    // Ensure the `userId` is correctly passed to `processListingsBatchWithOpenAI` if it's needed for tailoring prompts or associating data within that step.
    // The `StandardizedListing` type itself has `userId` and `feedId` fields that should be populated based on the context of this call.
    const processedListingsFromAI: StandardizedListing[] =
      successfullyProcessedForOpenAI.length > 0
        ? await processListingsBatchWithOpenAI(
            successfullyProcessedForOpenAI,
            CONCURRENT_OPENAI_CALLS,
            userId,
            feedId
          )
        : [];

    logger.info(
      `[ScrapingService][Feed:${feedId}] OpenAI processed ${processedListingsFromAI.length} listings.`
    );

    // The returned listings should now be in StandardizedListing format,
    // ready to be saved to the database by the calling service (feed.service.ts)
    return processedListingsFromAI;
  } catch (error) {
    logger.error(
      `[ScrapingService][Feed:${feedId}] Error in scrapeAndProcessUrl for ${sourceUrl}: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    throw error; // Re-throw to be handled by feed.service.ts
  }
}
