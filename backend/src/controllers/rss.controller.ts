/**
 * @file rss.controller.ts
 * @description
 * This controller is responsible for creating and serving RSS feeds based on Craigslist search URLs.
 * It allows users to submit a Craigslist search URL, generates a unique feed ID for it,
 * and then provides an RSS feed URL that, when accessed, will:
 *
 * Request for `/api/rss/feed/{feedId}` -> Check Cache -> If not cached:
 * 1. Get `baseCraigslistUrl` from `feedStore`.
 * 2. `fetchAndParseHtmlSearchResults(baseCraigslistUrl)`:
 *     - New Bright Data session -> Go to HTML search page -> Scrape listing URLs & initial data -> Disconnect
 * 3. For each listing URL from step 2 (CONCURRENTLY, up to a limit):
 *     - `scrapeDetailPageWithNewSession(listingUrl)`:
 *     - New Bright Data session -> Go to detail page -> Scrape full description & images -> Disconnect
 * 4. Combine initial data + detail page data
 * 5. Send to `processListingsBatchWithOpenAI`
 * 6. Upsert results into Prisma database Listing table
 * 7. Build RSS XML from the upserted data of the current run
 * 8. Cache the RSS XML
 * -> Send RSS XML to client
 */

import { Request, Response } from "express";
import crypto from "crypto";
import puppeteer, { Browser, Page } from "puppeteer";
import * as cheerio from "cheerio";
import prisma from "../config/database.js";
import {
  ListingSource,
  ListingIntent,
  ContactMethod,
  Listing as PrismaListing,
} from "@prisma/client";
import { processListingsBatchWithOpenAI } from "../services/processing.service.js";
import { StandardizedListing } from "../types/listing.types.js";
import { simplePLimit } from "../utils/simplePLimit.js"; // parallell limit

const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;

// Parmeters
const SEARCH_PAGE_FETCH_TIMEOUT_MS = 90000;
const DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000;
const DETAIL_PAGE_FETCH_DELAY_MS = 1000;
const CONCURRENT_DETAIL_FETCHES = 3;
const MAX_RETRIES_PER_PAGE = 2;
const RETRY_DELAY_MS = 3000;

const CONCURRENT_OPENAI_CALLS = 3;

// Cache for RSS feed XML
interface CacheEntry {
  xml: string;
  timestamp: number;
}
const rssCache = new Map<string, CacheEntry>();
const CACHE_DURATION_MS = 15 * 60 * 1000;

interface FeedStoreEntry {
  baseCraigslistUrl: string;
  createdAt: number;
}
const feedStore: Record<string, FeedStoreEntry> = {};

// Utility to escape XML special characters
function escapeXml(unsafe: string): string {
  if (typeof unsafe !== "string") {
    return "";
  }
  return unsafe.replace(/[<>&'""]/g, (c) => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return c;
    }
  });
}

// TTL cleanup
setInterval(() => {
  const now = Date.now();
  for (const [feedId, entry] of Object.entries(feedStore)) {
    if (now - entry.createdAt > 24 * 60 * 60 * 1000) {
      delete feedStore[feedId];
      rssCache.delete(feedId);
      console.log(
        `[TTL Cleanup] Removed stale feed definition and cache: ${feedId}`
      );
    }
  }
}, 60 * 60 * 1000);

export const createRssFeed = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { url: submittedUrl } = req.body;
    if (
      !submittedUrl ||
      typeof submittedUrl !== "string" ||
      !submittedUrl.includes("craigslist.org/search/")
    ) {
      res
        .status(400)
        .json({ error: "Invalid Craigslist search URL provided." });
      return;
    }
    const urlObject = new URL(submittedUrl);
    urlObject.searchParams.delete("format");
    urlObject.hash = "";
    const baseUrl = urlObject.toString();
    const feedId = crypto.randomBytes(8).toString("hex");
    feedStore[feedId] = { baseCraigslistUrl: baseUrl, createdAt: Date.now() };
    const serverBase = `${req.protocol}://${req.get("host")}`;
    res.status(201).json({
      feedId,
      rssFeedUrl: `${serverBase}/api/rss/feed/${feedId}`,
      originalUrl: baseUrl,
    });
  } catch (error) {
    console.error("Error in createRssFeed:", error);
    let message = "Invalid URL structure or other processing error.";
    if (error instanceof Error) message = error.message;
    res.status(400).json({ error: message });
  }
};

function sendXml(res: Response, xml: string): void {
  res
    .set("Content-Type", "application/rss+xml; charset=utf-8")
    .status(200)
    .send(xml);
}

function sendError(
  res: Response,
  code: number,
  message: string,
  baseLink?: string
): void {
  const safeMessage = escapeXml(message);
  const safeBaseLink = baseLink ? escapeXml(baseLink) : "";
  const errorXml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Error Generating Feed</title>${
    safeBaseLink ? `<link>${safeBaseLink}</link>` : ""
  }<description>${safeMessage}</description><item><title>${code} Error</title><description>${safeMessage}</description><pubDate>${new Date().toUTCString()}</pubDate><guid isPermaLink="false">${
    safeBaseLink || "error"
  }#${code}-${new Date().getTime()}</guid></item></channel></rss>`;
  res
    .set("Content-Type", "application/rss+xml; charset=utf-8")
    .status(code)
    .send(errorXml);
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetches and parses the HTML Craigslist search results page.
 */
async function fetchAndParseHtmlSearchResults(
  feedId: string,
  searchPageUrl: string
): Promise<any[]> {
  let browser: Browser | null = null;
  console.log(
    `[Feed: ${feedId}] Fetching HTML search results from: ${searchPageUrl}`
  );
  try {
    browser = await puppeteer.connect({
      browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
      defaultViewport: null,
    });
    const page: Page = await browser.newPage();

    const response = await page.goto(searchPageUrl, {
      waitUntil: "networkidle0",
      timeout: SEARCH_PAGE_FETCH_TIMEOUT_MS,
    });

    if (!response || !response.ok()) {
      throw new Error(
        `Failed to load search page ${searchPageUrl}, status: ${response?.status()}`
      );
    }

    const htmlContent = await page.content();
    await page.close();
    await browser.disconnect();

    const $ = cheerio.load(htmlContent);
    const items: any[] = [];

    // Use a comprehensive set of selectors for listing elements
    // Since Craigslist has many different HTML structures, we need to try multiple selectors
    // to find the listing elements

    // Whichever goes through works fine
    let listingElements = $("li.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("div.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("li.cl-static-search-result"); // Older CL versions
    if (listingElements.length === 0)
      listingElements = $(".result-row, .gallery-card, .posting-result"); // Broader compatibility

    console.log(
      `[Feed: ${feedId}] Found ${listingElements.length} potential listings from HTML search page.`
    );

    listingElements.each((_idx, el) => {
      const $el = $(el);
      let title = "";
      let post_url: string | undefined = undefined;

      // Try various selectors for title and URL
      let titleAnchor = $el
        .find(
          'a.posting-title, .title a, a.cl-search-result-title, a.cl-app-anchor[data-qa-id="posting-title-link"]'
        )
        .first();
      if (titleAnchor.length > 0) {
        title = titleAnchor.text().trim();
        post_url = titleAnchor.attr("href");
      } else if ($el.hasClass("cl-static-search-result")) {
        // Fallback for static results
        const staticAnchor = $el.find("a").first();
        title =
          staticAnchor.find("div.title").text().trim() ||
          $el.attr("title") ||
          "";
        post_url = staticAnchor.attr("href");
      } else {
        // Generic fallback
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
        console.warn(
          `[Feed: ${feedId}] Skipping item due to missing title or URL.`
        );
        return; // Skip if essential data is missing
      }

      // Resolve relative URLs
      if (post_url && !post_url.startsWith("http")) {
        try {
          post_url = new URL(post_url, searchPageUrl).toString();
        } catch (e) {
          console.warn(
            `[Feed: ${feedId}] Invalid relative URL found: ${post_url}. Skipping.`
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
            // For divs with background images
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
          $el.find(".posting-body .ilia-reset-font").text().trim() || "", // Attempt to get a snippet
        postDateISO: postDateISO
          ? new Date(postDateISO).toISOString()
          : new Date().toISOString(),
        priceStr,
        locationText,
        searchPageImages,
      });
    });
    console.log(
      `[Feed: ${feedId}] Successfully parsed ${items.length} items from HTML search results.`
    );
    return items;
  } catch (error) {
    console.error(
      `[Feed: ${feedId}] Error fetching or parsing HTML search results: ${
        (error as Error).message
      }`
    );
    if (browser && browser.isConnected()) {
      try {
        await browser.disconnect();
      } catch (e) {
        /* ignore */
      }
    }
    throw error;
  }
}

/**
 * Scrapes a single listing's detail page in a new, isolated browser session.
 */
async function scrapeDetailPageWithNewSession(
  feedId: string,
  itemData: { post_url: string; title: string }
): Promise<{
  post_url: string;
  rawHtmlDescription: string;
  rawTextDescription: string;
  detailPageImages: string[];
  jsonDataFromDetail: any;
  scrapedSuccessfully: boolean;
}> {
  // ... (scrapeDetailPageWithNewSession implementation remains the same as in V6)
  let browser: Browser | null = null;
  let success = false;
  let rawHtmlDescription = "";
  let rawTextDescription = "";
  let detailPageImages: string[] = [];
  let jsonDataFromDetail: any = null;

  console.log(
    `[Feed: ${feedId}] Detail page SCRAPE (new session) for: ${itemData.post_url}`
  );

  for (let attempt = 1; attempt <= MAX_RETRIES_PER_PAGE; attempt++) {
    try {
      browser = await puppeteer.connect({
        browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
        defaultViewport: null,
      });
      const page: Page = await browser.newPage();

      console.log(
        `[Feed: ${feedId}] Navigating to ${itemData.post_url} (Attempt ${attempt})`
      );
      const detailRes = await page.goto(itemData.post_url, {
        waitUntil: "domcontentloaded",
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
            console.warn(
              `[Feed: ${feedId}] Error parsing JSON-LD from ${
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
          console.warn(
            `[Feed: ${feedId}] #postingbody not found on ${itemData.post_url}. Trying body.`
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

        $d("script").each((_i, el) => {
          const scriptContent = $d(el).html();
          if (scriptContent && scriptContent.includes("var imgList =")) {
            try {
              const match = scriptContent.match(/var imgList\s*=\s*(\[.*?\]);/);
              if (match && match[1]) {
                const jsonString = match[1];
                const parsedImgList = JSON.parse(jsonString);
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
                          console.warn(
                            `[Feed: ${feedId}] Invalid relative image URL in imgList: ${imgEntry.url} from ${itemData.post_url}`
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
              console.warn(
                `[Feed: ${feedId}] Error parsing imgList script from ${
                  itemData.post_url
                }: ${(scriptParseError as Error).message}`
              );
            }
          }
        });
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
              console.warn(
                `[Feed: ${feedId}] Invalid relative image URL in img tag: ${imgSrc} from ${itemData.post_url}`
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
        console.log(
          `[Feed: ${feedId}] Found ${detailPageImages.length} images for ${itemData.post_url}.`
        );
        success = true;
        break;
      } else {
        console.warn(
          `[Feed: ${feedId}] Failed to load ${
            itemData.post_url
          } (Attempt ${attempt}), status: ${detailRes?.status()}`
        );
      }
    } catch (err: any) {
      console.error(
        `[Feed: ${feedId}] Error scraping ${itemData.post_url} (Attempt ${attempt}): ${err.message}`
      );
      if (attempt === MAX_RETRIES_PER_PAGE) {
        console.error(
          `[Feed: ${feedId}] Max retries for ${itemData.post_url}. This item will lack detailed description/images.`
        );
      } else {
        await delay(RETRY_DELAY_MS * attempt);
      }
    } finally {
      if (browser && browser.isConnected()) {
        try {
          const pages = await browser.pages();
          if (pages.length > 0) {
            for (const p of pages) {
              if (!p.isClosed()) await p.close();
            }
          }
          await browser.disconnect();
        } catch (e) {
          console.error(
            `[Feed: ${feedId}] Error disconnecting browser for ${
              itemData.post_url
            }: ${(e as Error).message}`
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

export const getRssFeed = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { feedId } = req.params;
  const limitDetailScraping = simplePLimit(CONCURRENT_DETAIL_FETCHES);

  if (!BRIGHTDATA_WEBSOCKET_URL) {
    console.error("BrightData WebSocket URL is not configured.");
    return sendError(
      res,
      500,
      "Service configuration error: Scraping endpoint not available."
    );
  }

  const feedEntry = feedStore[feedId];
  if (!feedEntry) {
    return sendError(
      res,
      404,
      "Feed definition not found. It may have expired or is invalid."
    );
  }
  const { baseCraigslistUrl, createdAt: feedDefinitionCreatedAt } = feedEntry;

  const cached = rssCache.get(feedId);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION_MS) {
    console.log(
      `[Feed: ${feedId}] Serving from cache for ${baseCraigslistUrl}`
    );
    return sendXml(res, cached.xml);
  }

  console.log(`[Feed: ${feedId}] Initiating scrape for ${baseCraigslistUrl}`);
  const listingsForCurrentRssFeed: PrismaListing[] = [];

  try {
    // Step 1: Fetch and parse HTML search results page
    const initialHtmlItems = await fetchAndParseHtmlSearchResults(
      feedId,
      baseCraigslistUrl
    );

    if (initialHtmlItems.length === 0) {
      console.log(
        `[Feed: ${feedId}] No items found in the HTML search results page.`
      );
    }

    if (initialHtmlItems.length > 0) await delay(DETAIL_PAGE_FETCH_DELAY_MS);

    const detailScrapingPromises = initialHtmlItems.map((htmlItem) =>
      limitDetailScraping(async () => {
        return scrapeDetailPageWithNewSession(feedId, {
          post_url: htmlItem.post_url,
          title: htmlItem.title,
        });
      })
    );
    const scrapedDetails = await Promise.all(detailScrapingPromises);

    console.log(
      `[Feed: ${feedId}] Finished scraping ${scrapedDetails.length} detail pages.`
    );

    // Step 3: Prepare data for OpenAI
    const listingsForOpenAIProcessing = initialHtmlItems.map((htmlItem) => {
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

      return {
        id: htmlItem.post_url,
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
    console.log(
      `[Feed: ${feedId}] ${successfullyProcessedForOpenAI.length} listings will be processed by OpenAI.`
    );

    // Step 4: Process with OpenAI
    const processedListingsFromAI: StandardizedListing[] =
      successfullyProcessedForOpenAI.length > 0
        ? await processListingsBatchWithOpenAI(
            successfullyProcessedForOpenAI,
            CONCURRENT_OPENAI_CALLS
          )
        : [];
    console.log(
      `[Feed: ${feedId}] OpenAI processed ${processedListingsFromAI.length} listings.`
    );

    // Step 5: Upsert to database
    const sourceUrlHostname = new URL(baseCraigslistUrl).hostname;
    const sourceCity = sourceUrlHostname.split(".")[0] || "unknown";
    let sourceRecord = await prisma.source.findFirst({
      where: { url: baseCraigslistUrl },
    });
    if (!sourceRecord) {
      sourceRecord = await prisma.source.create({
        data: {
          type: ListingSource.craigslist,
          name: `Craigslist Search - ${sourceCity}`,
          url: baseCraigslistUrl,
          city: sourceCity,
        },
      });
    }

    for (const standardizedListing of processedListingsFromAI) {
      if (!standardizedListing || !standardizedListing.postUrl) {
        console.warn(
          `[Feed: ${feedId}] OpenAI returned invalid item. Skipping.`
        );
        continue;
      }
      const originalHtmlItem = initialHtmlItems.find(
        (item) => item.post_url === standardizedListing.postUrl
      );
      if (
        !originalHtmlItem &&
        !successfullyProcessedForOpenAI.find(
          (item) => item.post_url === standardizedListing.postUrl
        )
      ) {
        console.warn(
          `[Feed: ${feedId}] OpenAI processed a listing not clearly from initial scrape or RSS: ${standardizedListing.postUrl}. Attempting to match by URL for safety.`
        );
        // This case should ideally not happen if successfullyProcessedForOpenAI is the source
        if (
          !initialHtmlItems.find(
            (item) => item.post_url === standardizedListing.postUrl
          )
        ) {
          continue;
        }
      }

      const detailData = scrapedDetails.find(
        (d) => d.post_url === standardizedListing.postUrl
      );
      let allImagesSet = new Set<string>();
      // Start with images from the search results page (if any)
      if (originalHtmlItem && originalHtmlItem.searchPageImages) {
        originalHtmlItem.searchPageImages.forEach((img: string) =>
          allImagesSet.add(img)
        );
      }
      // Add images from the detail page scrape
      if (detailData && detailData.detailPageImages) {
        detailData.detailPageImages.forEach((img) => allImagesSet.add(img));
      }
      // Merge images potentially added/modified by OpenAI
      if (standardizedListing.images) {
        standardizedListing.images.forEach((img) => allImagesSet.add(img));
      }
      const allImages = Array.from(allImagesSet);

      const pid =
        standardizedListing.postUrl.split("/").pop()?.replace(".html", "") ||
        crypto
          .createHash("md5")
          .update(standardizedListing.postUrl)
          .digest("hex");
      const casava_id = `cl-${sourceCity}-${pid}`;
      const price = parseFloat(
        String(standardizedListing.price || originalHtmlItem?.priceStr || "")
      );
      const rooms = parseInt(String(standardizedListing.rooms || ""), 10);
      const bathrooms = parseFloat(String(standardizedListing.bathrooms || ""));

      const listingDataForDb = {
        casavaId: casava_id,
        sourceId: sourceRecord.id,
        title: standardizedListing.title,
        description: standardizedListing.description,
        price: standardizedListing.price,
        availableFrom: standardizedListing.postTime
          ? new Date(standardizedListing.postTime)
          : new Date(),
        availableTo: standardizedListing.postTime
          ? new Date(
              new Date(standardizedListing.postTime).getTime() +
                365 * 24 * 60 * 60 * 1000
            )
          : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // Default to 1 year from now
        rooms: standardizedListing.rooms,
        bathrooms: standardizedListing.bathrooms,
        amenities:
          (standardizedListing as any).jsonDataFromDetail?.amenities || [],
        contactMethod:
          (standardizedListing as any).jsonDataFromDetail?.contact_method ||
          ContactMethod.OTHER,
        addressStreet:
          (standardizedListing as any).jsonDataFromDetail?.address?.street ||
          "",
        addressCity:
          (standardizedListing as any).location ||
          originalHtmlItem?.locationText ||
          "",
        addressState:
          (standardizedListing as any).jsonDataFromDetail?.address?.state || "",
        addressPostalCode: parseInt(
          (standardizedListing as any).jsonDataFromDetail?.address
            ?.postalCode || "0",
          10
        ),
        addressCountry:
          (standardizedListing as any).jsonDataFromDetail?.address?.country ||
          "US",
        images: standardizedListing.images,
        parking:
          (standardizedListing as any).jsonDataFromDetail?.parking === true,
        genderPreference:
          (standardizedListing as any).jsonDataFromDetail?.gender_preference ||
          "",
        postTime:
          standardizedListing.postTime ||
          originalHtmlItem?.postDateISO ||
          new Date().toISOString(),
        postUrl: standardizedListing.postUrl,
        source: ListingSource.craigslist,
        intent:
          (standardizedListing as any).jsonDataFromDetail?.intent ||
          ListingIntent.OFFERING,
        feedId: feedId,
      };

      try {
        const upserted = await prisma.listing.upsert({
          where: { postUrl: listingDataForDb.postUrl },
          create: listingDataForDb,
          update: { ...listingDataForDb, updatedAt: new Date() },
        });
        listingsForCurrentRssFeed.push(upserted);
      } catch (dbError) {
        console.error(
          `[Feed: ${feedId}] DB Upsert Error for ${listingDataForDb.postUrl}: ${
            (dbError as Error).message
          }`
        );
      }
    }
    console.log(
      `[Feed: ${feedId}] Upserted/Updated ${listingsForCurrentRssFeed.length} listings from current run.`
    );

    // Step 6: Generate final RSS XML
    const escapedBaseCraigslistUrl = escapeXml(baseCraigslistUrl);
    const selfLinkHref = escapeXml(
      `${req.protocol}://${req.get("host")}${req.originalUrl}`
    );
    let itemsXml = "";

    if (listingsForCurrentRssFeed.length > 0) {
      listingsForCurrentRssFeed.forEach((item: PrismaListing) => {
        const itemTitle = escapeXml(item.title || "Untitled Listing");
        let itemDescriptionHtml = `<strong>${itemTitle}</strong><br/>`;
        if (item.price !== null)
          itemDescriptionHtml += `Price: $${item.price}<br/>`;
        if (item.addressCity)
          itemDescriptionHtml += `Location: ${escapeXml(
            item.addressCity
          )}<br/>`;
        if (item.rooms !== null)
          itemDescriptionHtml += `Bedrooms: ${item.rooms}<br/>`;
        if (item.bathrooms !== null)
          itemDescriptionHtml += `Bathrooms: ${item.bathrooms}<br/>`;
        if (item.amenities && (item.amenities as string[]).length > 0)
          itemDescriptionHtml += `Amenities: ${escapeXml(
            (item.amenities as string[]).join(", ")
          )}<br/>`;
        const descriptionText =
          typeof item.description === "string" ? item.description : "";
        if (descriptionText) {
          itemDescriptionHtml += `<br/><strong>Full Description:</strong><br/><div>${descriptionText.replace(
            /\n/g,
            "<br/>"
          )}</div><br/>`;
        }
        itemDescriptionHtml += `Posted: ${new Date(
          item.postTime
        ).toLocaleDateString()}<br/>`;
        if (item.images && (item.images as string[]).length > 0) {
          itemDescriptionHtml += `Images:<br/>`;
          (item.images as string[]).slice(0, 5).forEach((imgSrc: string) => {
            itemDescriptionHtml += `<img src="${escapeXml(
              imgSrc
            )}" alt="${itemTitle}" style="max-width: 150px; max-height: 100px; margin: 3px; border: 1px solid #eee; display:inline-block;" onerror="this.style.display='none'" />`;
          });
          if ((item.images as string[]).length > 5)
            itemDescriptionHtml += `<span>... and ${
              (item.images as string[]).length - 5
            } more images.</span>`;
          itemDescriptionHtml += `<br/>`;
        }
        itemsXml += `
      <item>
        <title><![CDATA[${item.title || "Untitled Listing"}]]></title> 
        <link>${escapeXml(item.postUrl)}</link>
        <description><![CDATA[${itemDescriptionHtml}]]></description>
        <pubDate>${new Date(item.postTime).toUTCString()}</pubDate>
        <guid isPermaLink="true">${escapeXml(item.postUrl)}</guid>
      </item>`;
      });
    } else {
      const noItemsMessage =
        initialHtmlItems.length === 0
          ? "No items found in HTML search results."
          : "No new listings were successfully processed for the RSS feed in this run. Check logs for scraping errors.";
      itemsXml = `<item><title>${escapeXml(
        noItemsMessage
      )}</title><link>${escapedBaseCraigslistUrl}</link></item>`;
    }

    const rssOutputXml = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Craigslist Sublet Feed: ${escapeXml(sourceCity)}</title>
  <link>${escapedBaseCraigslistUrl}</link>
  <description>Sublet listings from ${escapedBaseCraigslistUrl} processed by Casava</description>
  <atom:link href="${selfLinkHref}" rel="self" type="application/rss+xml" />
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  <pubDate>${new Date(feedDefinitionCreatedAt).toUTCString()}</pubDate>
  <ttl>${Math.round(CACHE_DURATION_MS / (60 * 1000))}</ttl> 
  ${itemsXml}
</channel>
</rss>`;

    rssCache.set(feedId, { xml: rssOutputXml, timestamp: Date.now() });
    console.log(
      `[Feed: ${feedId}] Successfully generated RSS. Total items in XML from current run: ${listingsForCurrentRssFeed.length}`
    );
    return sendXml(res, rssOutputXml);
  } catch (error) {
    let errMsg = "Overall error in getRssFeed.";
    if (error instanceof Error) errMsg = error.message;
    console.error(
      `[Feed: ${feedId}] Overall error for ${baseCraigslistUrl}:`,
      error
    );
    return sendError(res, 500, `Overall error: ${errMsg}`, baseCraigslistUrl);
  }
};
