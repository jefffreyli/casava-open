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
import { processListingsBatchWithOpenAI } from "./processing.service.js";
import { simplePLimit } from "../utils/simplePLimit.js";
import logger from "../utils/logger.js";
import { prisma } from "../utils/prisma.js"; // Import Prisma client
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
const CONCURRENT_DETAIL_FETCHES = 3;
const MAX_RETRIES_PER_PAGE = 2;
const RETRY_DELAY_MS = 3000;
const CONCURRENT_OPENAI_CALLS = 3;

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
    await browser.disconnect();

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

      logger.info(
        `[ScrapingService][Feed:${feedIdForLogging}] Navigating to ${itemData.post_url} (Attempt ${attempt})`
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
          `[ScrapingService][Feed:${feedIdForLogging}] Max retries reached for ${itemData.post_url}. This item will lack detailed description/images.`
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
  };
}

export async function scrapeAndProcessUrl(
  sourceUrl: string,
  feedId: string,
  userId: string,
  sourceRecordId: string, // Pass the actual Source record ID
  sourceCityName: string // Pass the determined city name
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
    `[ScrapingService][Feed:${feedId}] Initiating scrape for URL: ${sourceUrl}, User: ${userId}`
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
          initialScrapeStatus: InitialScrapeStatus.COMPLETED, // Or FAILED if no items is an error
          initialScrapeProgress: 100,
          initialScrapeMessage: "No listings found at the source URL.",
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
        },
      });
      return [];
    }

    const totalInitialItems = initialHtmlItems.length;
    let detailScrapedCount = 0;

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FETCHING_LISTINGS, // Still fetching, but now details
        initialScrapeProgress: 20,
        initialScrapeMessage: `Found ${totalInitialItems} potential listings. Fetching details...`,
      },
    });

    await delay(DETAIL_PAGE_FETCH_DELAY_MS);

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
          20 + Math.floor((detailScrapedCount / totalInitialItems) * 30); // Progress from 20% to 50%
        if (
          index % Math.max(1, Math.floor(totalInitialItems / 10)) === 0 ||
          detailScrapedCount === totalInitialItems
        ) {
          // Update progress periodically
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              initialScrapeProgress: progress,
              initialScrapeMessage: `Workspaceed details for ${detailScrapedCount}/${totalInitialItems} listings...`,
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
        initialScrapeMessage: `Processing ${scrapedDetails.length} listings with AI...`,
      },
    });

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

    allProcessedListings =
      successfullyProcessedForOpenAI.length > 0
        ? await processListingsBatchWithOpenAI(
            successfullyProcessedForOpenAI,
            CONCURRENT_OPENAI_CALLS,
            userId,
            feedId
            // No explicit progress update callback for OpenAI batch, but can estimate
          )
        : [];

    // Estimate OpenAI progress update
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeProgress: 75, // Example: after OpenAI
        initialScrapeMessage: `AI processing complete. Saving ${allProcessedListings.length} listings...`,
      },
    });

    logger.info(
      `[ScrapingService][Feed:${feedId}] OpenAI processed ${allProcessedListings.length} listings.`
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

      // Ensure all required fields have defaults if not provided by AI
      const listingDataForDb: Prisma.ListingCreateManyInput = {
        casavaId: casava_id,
        sourceId: sourceRecordId, // Use the passed Source ID
        title: standardizedListing.title || "Untitled Listing",
        description:
          standardizedListing.description || "No description provided.",
        price:
          typeof standardizedListing.price === "number"
            ? standardizedListing.price
            : 0,
        availableFrom: standardizedListing.availableFrom
          ? new Date(standardizedListing.availableFrom)
          : new Date(),
        availableTo: standardizedListing.availableTo
          ? new Date(standardizedListing.availableTo)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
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
        postTime: standardizedListing.postTime || new Date().toISOString(),
        postUrl: standardizedListing.postUrl,
        source: ListingSource.craigslist, // Assuming this service is for Craigslist
        intent:
          (standardizedListing.intent as ListingIntent) ||
          ListingIntent.OFFERING,
        feedId: feedId,
        userId: userId,
      };
      savedToListings.push(listingDataForDb);

      const progress =
        80 + Math.floor(((index + 1) / allProcessedListings.length) * 20);
      if (
        index % Math.max(1, Math.floor(allProcessedListings.length / 5)) ===
          0 ||
        index + 1 === allProcessedListings.length
      ) {
        // Update progress periodically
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
        skipDuplicates: true, // Based on @unique constraints like postUrl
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
        scrapeStatus: ScrapeStatus.IDLE,
        lastScrapedAt: new Date(), // Also update lastScrapedAt for recurring logic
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
          250
        )}`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE, // Or FAILED
      },
    });
    throw error;
  }
}
