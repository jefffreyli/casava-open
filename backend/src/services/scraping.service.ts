// THIS IS THE BETTER FILE
// backend/src/services/scraping.service.ts
import puppeteer, { Browser, Page } from "puppeteer";
import * as cheerio from "cheerio";
import {
  StandardizedListing,
  Address as StandardizedAddress,
  ContactMethod as StandardizedContactMethod,
  ListingIntent as StandardizedListingIntent,
  ListingSource as StandardizedListingSource,
} from "../types/listing.types.js";
import { batchProcessListings } from "./processing.service.js";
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
} from "@prisma/client";
import crypto from "crypto";

const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;

const SEARCH_PAGE_FETCH_TIMEOUT_MS = 90000;
const DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000;
const DETAIL_PAGE_FETCH_DELAY_MS = 1000;
const CONCURRENT_DETAIL_FETCHES = 3; // Keep low to be respectful
const MAX_RETRIES_PER_PAGE = 2;
const RETRY_DELAY_MS = 3000;
const CONCURRENT_LLM_CALLS = 3;
const MAX_LISTINGS_PER_RUN = 2; // Explicit limit for the entire run

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchAndParseHtmlSearchResults(
  searchPageUrl: string,
  feedIdForLogging: string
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
    await browser.disconnect(); // Disconnect after fetching search results

    const $ = cheerio.load(htmlContent);
    const items: any[] = [];

    let listingElements = $("li.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("div.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("li.cl-static-search-result");
    if (listingElements.length === 0)
      listingElements = $(".result-row, .gallery-card, .posting-result"); // Common class for listings

    // Limit to MAX_LISTINGS_PER_RUN for the entire scraping operation
    const limitedListingElements = listingElements.slice(
      0,
      MAX_LISTINGS_PER_RUN
    );

    logger.info(
      `[ScrapingService][Feed:${feedIdForLogging}] Found ${listingElements.length} potential listings, processing up to ${limitedListingElements.length} from HTML search page.`
    );

    limitedListingElements.each((_idx, el) => {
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
        // Handle static results structure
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
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Skipping item due to missing title or URL.`
        );
        return; // Skip this item
      }

      // Resolve relative URLs
      if (post_url && !post_url.startsWith("http")) {
        try {
          post_url = new URL(post_url, searchPageUrl).toString();
        } catch (e) {
          logger.warn(
            `[ScrapingService][Feed:${feedIdForLogging}] Invalid relative URL found: ${post_url}. Skipping.`
          );
          return; // Skip this item
        }
      }
      if (!post_url) return; // Should be caught above, but as a safeguard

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

      // Date extraction from search results page (often less detailed)
      let postDateISO = $el.find("time[datetime]").attr("datetime");
      let scrapedPostDateText = $el.find("time.timeago").text().trim();

      if (!postDateISO) {
        // Fallback for elements without datetime attribute but with date text
        const dateTextElement = $el.find(".meta-date, .cl-timestamp").first();
        if (dateTextElement.length > 0) {
          scrapedPostDateText =
            dateTextElement.text().trim() || scrapedPostDateText;
          // Attempt to parse if it's a simple date string, otherwise rely on LLM for relative dates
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
                imgSrc = undefined; // Invalid relative URL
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
          : undefined,
        scrapedPostDateText: scrapedPostDateText || undefined, // Add textual date hint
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
      `[ScrapingService][Feed:${feedIdForLogging}] Error fetching or parsing HTML search results from ${searchPageUrl}: ${
        (error as Error).message
      }`,
      { stack: (error as Error).stack }
    );
    if (browser && browser.isConnected()) {
      try {
        await browser.disconnect();
      } catch (e) {
        /* ignore disconnect error */
      }
    }
    throw error;
  }
}

async function scrapeDetailPageWithNewSession(
  itemData: { post_url: string; title: string },
  feedIdForLogging: string
): Promise<{
  post_url: string;
  rawHtmlDescription: string;
  rawTextDescription: string;
  detailPageImages: string[];
  jsonDataFromDetail: any;
  scrapedSuccessfully: boolean;
  extractedPostTime?: string; // ISO string from <time datetime>
  extractedPostTimeText?: string; // Text like "posted: May 18" or "posted: 2 days ago"
  extractedUpdatedTimeText?: string; // Text like "updated: May 20" or "updated: 1 hour ago"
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

      logger.info(
        `[ScrapingService][Feed:${feedIdForLogging}] Navigating to ${itemData.post_url} (Attempt ${attempt})`
      );
      const detailRes = await page.goto(itemData.post_url, {
        waitUntil: "domcontentloaded", // Faster, less prone to timeout if page has many resources
        timeout: DETAIL_PAGE_FETCH_TIMEOUT_MS,
      });

      if (detailRes && detailRes.ok()) {
        const detailHtml = await page.content();
        const $d = cheerio.load(detailHtml);

        // --- Enhanced Date Extraction from Detail Page ---
        const postingInfos = $d(".postinginfos p.postinginfo.reveal");
        postingInfos.each((_i, el) => {
          const $infoEl = $d(el);
          const textContent = $infoEl.text().toLowerCase();
          const timeTag = $infoEl.find("time.date.timeago");
          const datetimeAttr = timeTag.attr("datetime");
          const timeText = timeTag.text().trim(); // e.g., "2025-05-18 08:58" or "x days ago"

          if (textContent.includes("posted")) {
            extractedPostTime = datetimeAttr || extractedPostTime;
            extractedPostTimeText = `posted: ${
              timeText ||
              $infoEl
                .text()
                .replace(/posted/i, "")
                .trim()
            }`;
            logger.info(
              `[ScrapingService][Feed:${feedIdForLogging}] Extracted PostTime (detail): datetime='${datetimeAttr}', text='${extractedPostTimeText}' for ${itemData.post_url}`
            );
          } else if (textContent.includes("updated")) {
            // Use updated time as postTime if primary postTime is missing or less specific
            if (!extractedPostTime && datetimeAttr)
              extractedPostTime = datetimeAttr;
            extractedUpdatedTimeText = `updated: ${
              timeText ||
              $infoEl
                .text()
                .replace(/updated/i, "")
                .trim()
            }`;
            logger.info(
              `[ScrapingService][Feed:${feedIdForLogging}] Extracted UpdatedTimeText (detail): '${extractedUpdatedTimeText}' for ${itemData.post_url}`
            );
          }
        });
        // Fallback if specific "posted:"/"updated:" <p> tags are not found, check for any <time datetime>
        if (!extractedPostTime) {
          const genericTimeTag = $d(
            "header.dateReplyBar time.date.timeago[datetime]"
          ).first();
          if (genericTimeTag.length > 0) {
            extractedPostTime = genericTimeTag.attr("datetime");
            extractedPostTimeText = `posted: ${genericTimeTag.text().trim()}`; // Assume it's post time
            logger.info(
              `[ScrapingService][Feed:${feedIdForLogging}] Extracted PostTime (generic header time tag): datetime='${extractedPostTime}', text='${extractedPostTimeText}' for ${itemData.post_url}`
            );
          }
        }

        // Availability Date Hint (existing logic seems okay)
        const attrGroup = $d(".attrgroup");
        if (attrGroup.length > 0) {
          const availableDateSpan = attrGroup
            .find('span:contains("available")')
            .first();
          if (availableDateSpan.length > 0) {
            const dateText = availableDateSpan.find("b").text().trim();
            if (dateText) {
              extractedAvailableDateText = dateText;
              logger.info(
                `[ScrapingService][Feed:${feedIdForLogging}] Extracted availability hint: "${extractedAvailableDateText}" for ${itemData.post_url}`
              );
            } else {
              const fullText = availableDateSpan
                .text()
                .replace(/available/i, "")
                .trim();
              if (fullText) {
                extractedAvailableDateText = fullText;
                logger.info(
                  `[ScrapingService][Feed:${feedIdForLogging}] Extracted availability hint (full text): "${extractedAvailableDateText}" for ${itemData.post_url}`
                );
              }
            }
          }
          const dateInput = attrGroup.find(
            'input[data-attr="housing_movein_date"][type="date"]'
          );
          if (dateInput.length > 0 && dateInput.attr("value")) {
            extractedAvailableDateText = dateInput.attr("value");
            logger.info(
              `[ScrapingService][Feed:${feedIdForLogging}] Extracted availability date from input: "${extractedAvailableDateText}" for ${itemData.post_url}`
            );
          }
        }
        // --- End Date Extraction ---

        const ldJsonScript = $d(
          'script[type="application/ld+json"]#ld_posting_data'
        ).html(); // More specific selector
        if (ldJsonScript) {
          try {
            jsonDataFromDetail = JSON.parse(ldJsonScript);
          } catch (e) {
            logger.warn(
              `[ScrapingService][Feed:${feedIdForLogging}] Error parsing JSON-LD from ${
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
            `[ScrapingService][Feed:${feedIdForLogging}] #postingbody not found on ${itemData.post_url}. Trying body.`
          );
          rawHtmlDescription = ($d("body").html() || "")
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
            .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
            .replace(/\s\s+/g, " ")
            .trim()
            .substring(0, 10000); // Limit length
          rawTextDescription = ($d("body").text() || "")
            .replace(/\s\s+/g, " ")
            .trim()
            .substring(0, 7000); // Limit length
        }

        // Image extraction (existing logic seems okay)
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
                `[ScrapingService][Feed:${feedIdForLogging}] Error parsing imgList script from ${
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
        break; // Successfully scraped, exit retry loop
      } else {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Failed to load ${
            itemData.post_url
          } (Attempt ${attempt}), status: ${detailRes?.status()}`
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
        await delay(RETRY_DELAY_MS * attempt); // Exponential backoff might be too aggressive with BrightData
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
            `[ScrapingService][Feed:${feedIdForLogging}] Error disconnecting browser for ${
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
    extractedPostTime,
    extractedPostTimeText,
    extractedUpdatedTimeText,
    extractedAvailableDateText,
  };
}

export async function scrapeAndProcessUrl(
  sourceUrl: string,
  feedId: string,
  userId: string,
  sourceRecordId: string,
  sourceCityName: string // Added to pass city context
): Promise<StandardizedListing[]> {
  if (!BRIGHTDATA_WEBSOCKET_URL) {
    logger.error(
      "[ScrapingService] BrightData WebSocket URL is not configured. Cannot scrape."
    );
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FAILED,
        initialScrapeMessage:
          "Scraping service not configured (BrightData URL missing).",
        initialScrapeEndedAt: new Date(),
      },
    });
    throw new Error("Scraping service is not configured.");
  }

  logger.info(
    `[ScrapingService][Feed:${feedId}] Initiating scrape for URL: ${sourceUrl}, User: ${userId}, CityContext: ${sourceCityName}`
  );
  const limitDetailScraping = simplePLimit(CONCURRENT_DETAIL_FETCHES);
  let allProcessedListings: StandardizedListing[] = [];

  try {
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FETCHING_LISTINGS,
        initialScrapeProgress: 10,
        initialScrapeMessage: "Gathering initial listings from source...",
      },
    });
    const initialHtmlItems = await fetchAndParseHtmlSearchResults(
      sourceUrl,
      feedId
    );

    if (initialHtmlItems.length === 0) {
      logger.info(
        `[ScrapingService][Feed:${feedId}] No items found in the HTML search results page for ${sourceUrl}.`
      );
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.COMPLETED,
          initialScrapeProgress: 100,
          initialScrapeMessage: "No listings found at the source URL.",
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
        },
      });
      return [];
    }

    const totalInitialItems = initialHtmlItems.length; // This is already capped at MAX_LISTINGS_PER_RUN
    let detailScrapedCount = 0;

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FETCHING_LISTINGS,
        initialScrapeProgress: 20,
        initialScrapeMessage: `Found ${totalInitialItems} potential listings. Fetching details...`,
      },
    });

    await delay(DETAIL_PAGE_FETCH_DELAY_MS); // Brief pause before detail scraping

    const detailScrapingPromises = initialHtmlItems.map((htmlItem, index) =>
      limitDetailScraping(async () => {
        const detail = await scrapeDetailPageWithNewSession(
          {
            post_url: htmlItem.post_url,
            title: htmlItem.title,
          },
          feedId
        );
        detailScrapedCount++;
        const progress =
          20 + Math.floor((detailScrapedCount / totalInitialItems) * 30); // 20% to 50% for detail scraping
        if (
          index % Math.max(1, Math.floor(totalInitialItems / 10)) === 0 ||
          detailScrapedCount === totalInitialItems
        ) {
          // Update progress less frequently or at the end
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              initialScrapeProgress: progress,
              initialScrapeMessage: `Fetched details for ${detailScrapedCount}/${totalInitialItems} listings...`,
            },
          });
        }
        return detail;
      })
    );
    const scrapedDetails = await Promise.all(detailScrapingPromises);
    logger.info(
      `[ScrapingService][Feed:${feedId}] Finished scraping ${scrapedDetails.length} detail pages.`
    );

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.PROCESSING_LISTINGS,
        initialScrapeProgress: 50,
        initialScrapeMessage: `Processing ${scrapedDetails.length} listings...`,
      },
    });

    const listingsForLLMProcessing = initialHtmlItems.map((htmlItem) => {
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
        // Pass all extracted date info to LLM for best interpretation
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
        sourceCityNameForProcessing: sourceCityName, // Pass city context
      };
    });

    const successfullyProcessedForLLM = listingsForLLMProcessing.filter(
      (item: {
        scrapedSuccessfully: boolean;
        initialDescription?: string;
        description?: string;
        images: string[];
      }) =>
        item.scrapedSuccessfully || item.description || item.images.length > 0
    );

    logger.info(
      `[ScrapingService][Feed:${feedId}] ${successfullyProcessedForLLM.length} listings prepared for LLM processing.`
    );

    allProcessedListings =
      successfullyProcessedForLLM.length > 0
        ? await batchProcessListings(
            successfullyProcessedForLLM,
            CONCURRENT_LLM_CALLS,
            userId,
            feedId,
            sourceCityName // Pass city context to batch processor
          )
        : [];

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeProgress: 75, // After AI processing
        initialScrapeMessage: `AI processing complete. Saving ${allProcessedListings.length} listings...`,
      },
    });

    logger.info(
      `[ScrapingService][Feed:${feedId}] LLM processed ${allProcessedListings.length} listings.`
    );

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.SAVING_LISTINGS,
        initialScrapeProgress: 80,
        initialScrapeMessage: `Saving ${allProcessedListings.length} listings to database...`,
      },
    });

    const savedToListings: Prisma.ListingCreateManyInput[] = [];
    for (const [index, standardizedListing] of allProcessedListings.entries()) {
      if (!standardizedListing || !standardizedListing.postUrl) {
        logger.warn(
          `[ScrapingService][Feed:${feedId}] Skipping an invalid listing from AI for feed ${feedId}. Listing: ${JSON.stringify(
            standardizedListing
          )}`
        );
        continue;
      }
      const pid =
        standardizedListing.postUrl.split("/").pop()?.replace(".html", "") ||
        crypto
          .createHash("md5")
          .update(standardizedListing.postUrl)
          .digest("hex");
      const casava_id =
        standardizedListing.casavaId || `cl-${sourceCityName}-${pid}`;

      let finalPostTime = standardizedListing.postTime; // Already an ISO string from Zod transform
      if (!finalPostTime || isNaN(new Date(finalPostTime).getTime())) {
        logger.warn(
          `[ScrapingService][Feed:${feedId}] Invalid or missing postTime for ${standardizedListing.postUrl} after processing. Defaulting to now.`
        );
        finalPostTime = new Date().toISOString();
      }

      let finalAvailableFrom = standardizedListing.availableFrom; // Already a Date from Zod transform
      if (
        !finalAvailableFrom ||
        isNaN(new Date(finalAvailableFrom).getTime())
      ) {
        logger.warn(
          `[ScrapingService][Feed:${feedId}] Invalid or missing availableFrom for ${standardizedListing.postUrl} after processing. Defaulting to now.`
        );
        finalAvailableFrom = new Date();
      } else if (typeof finalAvailableFrom === "string") {
        finalAvailableFrom = new Date(finalAvailableFrom);
      }

      let finalAvailableTo = standardizedListing.availableTo; // Already a Date from Zod transform
      if (!finalAvailableTo || isNaN(new Date(finalAvailableTo).getTime())) {
        logger.warn(
          `[ScrapingService][Feed:${feedId}] Invalid or missing availableTo for ${standardizedListing.postUrl} after processing. Defaulting to 30 days from now.`
        );
        finalAvailableTo = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      } else if (typeof finalAvailableTo === "string") {
        finalAvailableTo = new Date(finalAvailableTo);
      }

      const listingDataForDb: Prisma.ListingCreateManyInput = {
        casavaId: casava_id,
        sourceId: sourceRecordId,
        title: standardizedListing.title || "Untitled Listing",
        description:
          standardizedListing.description || "No description provided.",
        price:
          typeof standardizedListing.price === "number"
            ? standardizedListing.price
            : 0,
        availableFrom: finalAvailableFrom,
        availableTo: finalAvailableTo,
        rooms:
          typeof standardizedListing.rooms === "number"
            ? standardizedListing.rooms
            : 1,
        bathrooms:
          typeof standardizedListing.bathrooms === "number"
            ? standardizedListing.bathrooms
            : 1,
        amenities: standardizedListing.amenities || [],
        contactMethod:
          (standardizedListing.contactMethod as ContactMethod) ||
          ContactMethod.OTHER,
        addressStreet: standardizedListing.address?.street || "Not specified",
        addressCity: standardizedListing.address?.city || sourceCityName,
        addressState: standardizedListing.address?.state || "N/A",
        addressPostalCode: standardizedListing.address?.postalCode || 0,
        addressCountry: standardizedListing.address?.country || "USA",
        images: standardizedListing.images || [],
        parking: standardizedListing.parking || false,
        genderPreference: standardizedListing.genderPreference || "N/A",
        postTime: finalPostTime,
        postUrl: standardizedListing.postUrl,
        source: ListingSource.craigslist,
        intent:
          (standardizedListing.intent as ListingIntent) ||
          ListingIntent.OFFERING,
        feedId: feedId,
        userId: userId,
      };
      savedToListings.push(listingDataForDb);

      const progress =
        80 + Math.floor(((index + 1) / allProcessedListings.length) * 20); // 80% to 100% for saving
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

    if (savedToListings.length > 0) {
      await prisma.listing.createMany({
        data: savedToListings,
        skipDuplicates: true, // Based on unique constraints like postUrl
      });
      logger.info(
        `[ScrapingService][Feed:${feedId}] Batch saved ${savedToListings.length} listings to the database.`
      );
    }

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.COMPLETED,
        initialScrapeProgress: 100,
        initialScrapeMessage: `Initial scrape completed. ${allProcessedListings.length} listings processed.`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE, // Ready for next scheduled scrape if cron is enabled
        lastScrapedAt: new Date(),
      },
    });

    return allProcessedListings;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown scraping error";
    logger.error(
      `[ScrapingService][Feed:${feedId}] Error in scrapeAndProcessUrl for ${sourceUrl}: ${errorMessage}`,
      { stack: (error as Error).stack }
    );
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FAILED,
        initialScrapeMessage: `Scraping failed: ${errorMessage.substring(
          0,
          250 // Limit message length
        )}`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE, // Reset status
      },
    });
    throw error; // Re-throw for higher-level handling if necessary
  }
}
