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
  Feed as PrismaFeed,
} from "@prisma/client";
import crypto from "crypto";

const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;

const SEARCH_PAGE_FETCH_TIMEOUT_MS = 90000;
const DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000;
const DETAIL_PAGE_FETCH_DELAY_MS = 1000;
const CRON_DETAIL_PAGE_FETCH_DELAY_MS = 500;
const CONCURRENT_DETAIL_FETCHES = 3;
const MAX_RETRIES_PER_PAGE = 2;
const RETRY_DELAY_MS = 3000;
const CONCURRENT_LLM_CALLS = 3;
const MAX_LISTINGS_PER_FULL_RUN = parseInt(
  process.env.MAX_LISTINGS_PER_FULL_RUN || "15",
  10
);
const MAX_ITEMS_FOR_CHANGE_CHECK = parseInt(
  process.env.MAX_ITEMS_FOR_CHANGE_CHECK || "10",
  10
);

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchAndParseHtmlSearchResults(
  searchPageUrl: string,
  feedIdForLogging: string,
  maxItemsToParse?: number
): Promise<any[]> {
  let browser: Browser | null = null;
  logger.info(
    `[ScrapingService][Feed:${feedIdForLogging}] Fetching HTML search results from: ${searchPageUrl}. Max items to parse: ${
      maxItemsToParse || "all"
    }`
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

    const headersToSet: Record<string, string> = {};

    try {
      const urlObj = new URL(searchPageUrl);
      if (
        urlObj.hostname.endsWith(".ngrok.io") ||
        urlObj.hostname.endsWith(".ngrok-free.app")
      ) {
        headersToSet["ngrok-skip-browser-warning"] = "true";
        logger.info(
          `[ScrapingService][Feed:${feedIdForLogging}] Setting ngrok-skip-browser-warning header for URL: ${searchPageUrl}`
        );
      }
    } catch (e) {
      logger.warn(
        `[ScrapingService][Feed:${feedIdForLogging}] Invalid searchPageUrl for ngrok header check: ${searchPageUrl}. Error: ${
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
        `[ScrapingService][Feed:${feedIdForLogging}] Failed to load search page ${searchPageUrl}, status: ${status}. Page content snippet: ${pageContentForError.substring(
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

    let listingElements = $("li.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("div.cl-search-result");
    if (listingElements.length === 0)
      listingElements = $("li.cl-static-search-result");
    if (listingElements.length === 0)
      listingElements = $(".result-row, .gallery-card, .posting-result");

    const elementsToProcess = maxItemsToParse
      ? listingElements.slice(0, maxItemsToParse)
      : listingElements;

    logger.info(
      `[ScrapingService][Feed:${feedIdForLogging}] Found ${listingElements.length} potential listings, processing up to ${elementsToProcess.length} from HTML search page.`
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
        post_url = `https://${baseDomain}/d/some-category-path/${source_id_from_element}.html`;
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Constructed post_url ${post_url} from data-pid/data-id. May need path adjustment.`
        );
      }

      if (!title || !post_url) {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Skipping item due to missing title or URL. Title: '${title}', URL: '${post_url}'`
        );
        return;
      }

      if (post_url && !post_url.startsWith("http")) {
        try {
          post_url = new URL(post_url, searchPageUrl).toString();
        } catch (e) {
          logger.warn(
            `[ScrapingService][Feed:${feedIdForLogging}] Invalid relative URL found: ${post_url}. Skipping. Error: ${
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
    throw error;
  } finally {
    if (browser && browser.isConnected()) {
      try {
        await browser.disconnect();
      } catch (e) {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Error disconnecting browser after HTML search results: ${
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

      const headersToSet: Record<string, string> = {
        // Add any other default headers here
        // 'User-Agent': 'Your-Custom-User-Agent-String',
      };
      try {
        const urlObj = new URL(itemData.post_url);
        if (
          urlObj.hostname.endsWith(".ngrok.io") ||
          urlObj.hostname.endsWith(".ngrok-free.app")
        ) {
          headersToSet["ngrok-skip-browser-warning"] = "true";
          logger.info(
            `[ScrapingService][Feed:${feedIdForLogging}] Setting ngrok-skip-browser-warning header for URL: ${itemData.post_url}`
          );
        }
      } catch (e) {
        logger.warn(
          `[ScrapingService][Feed:${feedIdForLogging}] Invalid itemData.post_url for ngrok header check: ${
            itemData.post_url
          }. Error: ${(e as Error).message}`
        );
      }

      if (Object.keys(headersToSet).length > 0) {
        await page.setExtraHTTPHeaders(headersToSet);
      }

      await page.setDefaultNavigationTimeout(DETAIL_PAGE_FETCH_TIMEOUT_MS);

      logger.info(
        `[ScrapingService][Feed:${feedIdForLogging}] Navigating to ${itemData.post_url} (Attempt ${attempt})`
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
              /* ignore */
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
        success = true;
        break;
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
          `[ScrapingService][Feed:${feedIdForLogging}] Max retries reached for ${itemData.post_url}.`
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

export async function scrapeAndProcessUrl(
  sourceUrl: string,
  feedId: string,
  userId: string,
  sourceRecordId: string,
  sourceCityName: string,
  maxListingsToFetch: number = MAX_LISTINGS_PER_FULL_RUN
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
    `[ScrapingService][Feed:${feedId}] Initiating scrape for URL: ${sourceUrl}, User: ${userId}, CityContext: ${sourceCityName}, MaxListings: ${maxListingsToFetch}`
  );
  const limitDetailScraping = simplePLimit(CONCURRENT_DETAIL_FETCHES);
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

    const initialHtmlItems = await fetchAndParseHtmlSearchResults(
      sourceUrl,
      feedId,
      maxListingsToFetch
    );

    if (initialHtmlItems.length === 0) {
      logger.info(
        `[ScrapingService][Feed:${feedId}] No items found in the HTML search results page for ${sourceUrl}.`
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
          initialScrapeMessage: `Found ${totalInitialItems} potential listings. Fetching details...`,
        },
      });
    }

    await delay(
      isInitialScrape
        ? DETAIL_PAGE_FETCH_DELAY_MS
        : CRON_DETAIL_PAGE_FETCH_DELAY_MS
    );

    const detailScrapingPromises = initialHtmlItems.map((htmlItem, index) =>
      limitDetailScraping(async () => {
        const detail = await scrapeDetailPageWithNewSession(
          {
            post_url: htmlItem.post_url,
            title: htmlItem.title,
          },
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
      `[ScrapingService][Feed:${feedId}] Finished scraping ${scrapedDetails.length} detail pages.`
    );

    if (isInitialScrape) {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.PROCESSING_LISTINGS,
          initialScrapeProgress: 50,
          initialScrapeMessage: `Processing ${scrapedDetails.length} listings...`,
        },
      });
    }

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
        images: Array.from(combinedImages),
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
            sourceCityName
          )
        : [];

    if (isInitialScrape) {
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeProgress: 75,
          initialScrapeMessage: `AI processing complete. Saving ${allProcessedListings.length} listings...`,
        },
      });
    }

    logger.info(
      `[ScrapingService][Feed:${feedId}] LLM processed ${allProcessedListings.length} listings.`
    );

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

      let finalPostTime = standardizedListing.postTime;
      if (!finalPostTime || isNaN(new Date(finalPostTime).getTime())) {
        finalPostTime = new Date().toISOString();
      }

      let finalAvailableFrom = standardizedListing.availableFrom;
      if (
        !finalAvailableFrom ||
        isNaN(new Date(finalAvailableFrom).getTime())
      ) {
        finalAvailableFrom = new Date();
      } else if (typeof finalAvailableFrom === "string") {
        finalAvailableFrom = new Date(finalAvailableFrom);
      }

      let finalAvailableTo = standardizedListing.availableTo;
      if (!finalAvailableTo || isNaN(new Date(finalAvailableTo).getTime())) {
        finalAvailableTo = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      } else if (typeof finalAvailableTo === "string") {
        finalAvailableTo = new Date(finalAvailableTo);
      }

      const listingDataForDb: Prisma.ListingCreateManyInput = {
        casavaId: casava_id,
        sourceId: standardizedListing.sourceId || pid,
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
        source: ListingSource.craigslist, // Explicitly craigslist as per current function's focus
        intent:
          (standardizedListing.intent as ListingIntent) ||
          ListingIntent.OFFERING,
        feedId: feedId,
        userId: userId,
      };
      savedToListings.push(listingDataForDb);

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

    if (savedToListings.length > 0) {
      await prisma.listing.createMany({
        data: savedToListings,
        skipDuplicates: true,
      });
      logger.info(
        `[ScrapingService][Feed:${feedId}] Batch saved/updated ${savedToListings.length} listings to the database.`
      );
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
      `[ScrapingService][Feed:${feedId}] Error in scrapeAndProcessUrl for ${sourceUrl}: ${errorMessage}`,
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
  feed: PrismaFeed,
  maxItemsToCheck: number = MAX_ITEMS_FOR_CHANGE_CHECK
): Promise<string[]> {
  logger.info(
    `[ScrapingService] Fetching latest listing identifiers for feed: ${feed.name} (ID: ${feed.id}), URL: ${feed.url}, MaxItems: ${maxItemsToCheck}`
  );
  try {
    if (!BRIGHTDATA_WEBSOCKET_URL) {
      throw new Error("BrightData WebSocket URL not configured.");
    }
    const rawItems = await fetchAndParseHtmlSearchResults(
      feed.url,
      feed.id,
      maxItemsToCheck
    );

    const identifiers = rawItems
      .map((item) => item.post_url || item.id)
      .filter((id) => id);
    logger.info(
      `[ScrapingService] Found ${identifiers.length} identifiers for feed ${feed.id}`
    );
    return identifiers;
  } catch (error) {
    logger.error(
      `[ScrapingService] Error fetching latest listing identifiers for feed ${
        feed.id
      }: ${(error as Error).message}`
    );
    return [];
  }
}
