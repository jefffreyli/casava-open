// backend/src/sources/craigslist/scraper.ts
import puppeteer, { Browser, Page } from "puppeteer";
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
import dotenv from "dotenv";

dotenv.config();

const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;
const SEARCH_PAGE_FETCH_TIMEOUT_MS = 90000;
const DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000;
const MAX_RETRIES_PER_PAGE = 2;
const RETRY_DELAY_MS = 3000;
const MAX_CONCURRENT_SESSIONS = parseInt(process.env.MAX_CONCURRENT_SESSIONS || "8", 10);

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Singleton browser pool instance
let browserPool: BrowserPool | null = null;

function getBrowserPool(): BrowserPool {
  if (!browserPool && BRIGHTDATA_WEBSOCKET_URL) {
    browserPool = new BrowserPool(BRIGHTDATA_WEBSOCKET_URL, MAX_CONCURRENT_SESSIONS);
    logger.info(`[CraigslistScraper] Browser pool initialized with max ${MAX_CONCURRENT_SESSIONS} concurrent sessions`);
  }
  if (!browserPool) {
    throw new Error("Browser pool could not be initialized - missing WebSocket URL");
  }
  return browserPool;
}

// Date normalization utility to add current year to dates that don't specify year
function normalizeDateWithCurrentYear(dateText: string): string {
  if (!dateText) return dateText;

  const currentYear = new Date().getFullYear();
  const cleanText = dateText.trim();

  // If the text already contains a 4-digit year, return as-is
  if (/\b\d{4}\b/.test(cleanText)) {
    return cleanText;
  }

  // Common date patterns that need year normalization
  const monthDayPatterns = [
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{1,2}\b/i,
    /\b\d{1,2}\/\d{1,2}\b/, // MM/DD format
    /\b\d{1,2}-\d{1,2}\b/, // MM-DD format
  ];

  for (const pattern of monthDayPatterns) {
    if (pattern.test(cleanText)) {
      return `${cleanText} ${currentYear}`;
    }
  }

  return cleanText;
}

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

export class CraigslistScraper implements IScraper {
  async getLatestItems(source: Source, maxItems?: number): Promise<RawItem[]> {
    if (!BRIGHTDATA_WEBSOCKET_URL) {
      throw new Error(
        "BrightData WebSocket URL (BRIGHTDATA_SCRAPING_BROWSER_URL) is not configured for Craigslist."
      );
    }

    const pool = getBrowserPool();
    let browser: Browser | null = null;
    let page: Page | null = null;
    
    logger.info(
      `[CraigslistScraper] Fetching HTML search results from: ${
        source.url
      }. Max items to parse: ${maxItems || "all"}`
    );

    try {
      browser = await pool.acquire();
      const poolStats = pool.getStats();
      logger.debug(
        `[CraigslistScraper] Browser acquired from pool. Pool stats: ${JSON.stringify(poolStats)}`
      );
      
      page = await browser.newPage();

      const headersToSet: Record<string, string> = {};

      try {
        const urlObj = new URL(source.url);
        if (
          urlObj.hostname.endsWith(".ngrok.io") ||
          urlObj.hostname.endsWith(".ngrok-free.app")
        ) {
          headersToSet["ngrok-skip-browser-warning"] = "true";
          logger.info(
            `[CraigslistScraper] Setting ngrok-skip-browser-warning header for URL: ${source.url}`
          );
        }
      } catch (e) {
        logger.warn(
          `[CraigslistScraper] Invalid searchPageUrl for ngrok header check: ${
            source.url
          }. Error: ${(e as Error).message}`
        );
      }

      if (Object.keys(headersToSet).length > 0) {
        await page.setExtraHTTPHeaders(headersToSet);
      }

      await page.setDefaultNavigationTimeout(SEARCH_PAGE_FETCH_TIMEOUT_MS);

      const response = await page.goto(source.url, {
        waitUntil: "networkidle0",
      });

      if (!response || !response.ok()) {
        const status = response?.status();
        const pageContentForError = await page
          .content()
          .catch(() => "Could not get page content for error");
        logger.error(
          `[CraigslistScraper] Failed to load search page ${
            source.url
          }, status: ${status}. Page content snippet: ${pageContentForError.substring(
            0,
            500
          )}`
        );
        throw new Error(
          `Failed to load search page ${source.url}, status: ${status}`
        );
      }

      const htmlContent = await page.content();
      await page.close();

      const $ = cheerio.load(htmlContent);
      const items: RawItem[] = [];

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
          `[CraigslistScraper] No listings found with primary selectors. Trying secondary selectors.`
        );
        listingElements = $(secondarySelectors.join(", "));
      }

      const elementsToProcess = maxItems
        ? listingElements.slice(0, maxItems)
        : listingElements;

      logger.info(
        `[CraigslistScraper] Found ${listingElements.length} potential listings, processing up to ${elementsToProcess.length} from HTML search page.`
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
          const baseDomain = new URL(source.url).hostname;
          post_url = `https://${baseDomain}/d/some-category-path/${source_id_from_element}.html`;
          logger.warn(
            `[CraigslistScraper] Constructed post_url ${post_url} from data-pid/data-id. May need path adjustment.`
          );
        }

        if (!title || !post_url) {
          logger.warn(
            `[CraigslistScraper] Skipping item due to missing title or URL. Title: '${title}', URL: '${post_url}'. Element HTML: ${$el
              .html()
              ?.substring(0, 200)}...`
          );
          return;
        }

        if (post_url && !post_url.startsWith("http")) {
          try {
            post_url = new URL(post_url, source.url).toString();
          } catch (e) {
            logger.warn(
              `[CraigslistScraper] Invalid relative URL found: ${post_url}. Skipping. Error: ${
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
              imgSrc = imgSrc
                .replace(/^url\(['"]?/, "")
                .replace(/['"]?\)$/, "");

            if (imgSrc) {
              if (!imgSrc.startsWith("http") && !imgSrc.startsWith("data:")) {
                try {
                  imgSrc = new URL(imgSrc, source.url).toString();
                } catch (e) {
                  imgSrc = undefined;
                }
              }
              if (
                imgSrc &&
                (imgSrc.startsWith("data:image") ||
                  imgSrc.startsWith("http")) &&
                !searchPageImages.includes(imgSrc)
              ) {
                searchPageImages.push(imgSrc);
              }
            }
          });

        items.push({
          id: source_id_from_element || post_url,
          url: post_url,
          title,
          price: priceStr,
          location: locationText,
          postTime: postDateISO
            ? new Date(postDateISO).toISOString()
            : undefined,
          images: searchPageImages,
        });
      });

      logger.info(
        `[CraigslistScraper] Successfully parsed ${items.length} items from HTML search results.`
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
        `[CraigslistScraper] Error fetching or parsing HTML search results from ${
          source.url
        }: ${
          (error as Error).message
        }. Page content snippet: ${pageContentSnippet}`,
        { stack: (error as Error).stack }
      );
      throw error;
    } finally {
      if (page && !page.isClosed()) {
        try {
          await page.close();
        } catch (e) {
          logger.warn(`[CraigslistScraper] Error closing page: ${(e as Error).message}`);
        }
      }
      
      if (browser) {
        try {
          await pool.release(browser);
          logger.debug(`[CraigslistScraper] Browser released back to pool`);
        } catch (e) {
          logger.warn(
            `[CraigslistScraper] Error releasing browser to pool: ${
              (e as Error).message
            }`
          );
        }
      }
    }
  }

  async getItemDetails(
    rawItem: RawItem,
    feedIdForLogging: string
  ): Promise<DetailedItem> {
    const pool = getBrowserPool();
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
    let extractedUpdatedTimeText: string | undefined;
    let extractedAvailableDateText: string | undefined;
    let extractedPrice: string | undefined;

    logger.info(
      `[CraigslistScraper] Detail page SCRAPE for: ${rawItem.url}`
    );

    for (let attempt = 1; attempt <= MAX_RETRIES_PER_PAGE; attempt++) {
      try {
        if (!BRIGHTDATA_WEBSOCKET_URL) {
          throw new Error(
            "BrightData WebSocket URL (BRIGHTDATA_SCRAPING_BROWSER_URL) is not configured for Craigslist detail."
          );
        }
        
        browser = await pool.acquire();
        const poolStats = pool.getStats();
        logger.debug(
          `[CraigslistScraper] Browser acquired for detail page. Pool stats: ${JSON.stringify(poolStats)}`
        );
        
        // Always create a fresh page to avoid navigation limits
        page = await browser.newPage();

        const headersToSet: Record<string, string> = {};
        try {
          const urlObj = new URL(rawItem.url);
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
          `[CraigslistScraper] Navigating to ${rawItem.url} (Attempt ${attempt})`
        );
        const detailRes = await page.goto(rawItem.url, {
          waitUntil: "domcontentloaded",
        });

        if (detailRes && detailRes.ok()) {
          const detailHtml = await page.content();
          const $d = cheerio.load(detailHtml);

          // Extract posting information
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

          // Extract price from the title section
          const priceElement = $d(
            ".postingtitle .price, h1 .price, .price"
          ).first();
          if (priceElement.length > 0) {
            extractedPrice = priceElement.text().trim();
            // Add price to attributes list for comprehensive extraction
            if (extractedPrice && !attributes.includes(extractedPrice)) {
              attributes.unshift(extractedPrice); // Add at the beginning as it's important
            }
            logger.info(
              `[CraigslistScraper] Extracted price from title: ${extractedPrice}`
            );
          }

          // Extract structured attributes from .attrgroup section
          const attrGroup = $d(".attrgroup");
          if (attrGroup.length > 0) {
            // Extract individual attribute spans
            $d("div.attrgroup > span").each((_i, el) => {
              const attributeText = $d(el).text().trim();
              if (attributeText) {
                attributes.push(attributeText);
                // Check if this attribute contains availability information
                if (attributeText.toLowerCase().includes("available")) {
                  extractedAvailableDateText = normalizeDateWithCurrentYear(
                    attributeText.replace(/available/i, "").trim()
                  );
                }
              }
            });

            // Also check for date inputs which might contain move-in dates
            const dateInput = attrGroup.find(
              'input[data-attr="housing_movein_date"][type="date"]'
            );
            if (dateInput.length > 0 && dateInput.attr("value")) {
              extractedAvailableDateText = normalizeDateWithCurrentYear(
                dateInput.attr("value") || ""
              );
            }

            // Extract housing-specific attributes
            const housingAttrs = attrGroup.find(".attr");
            housingAttrs.each((_i, el) => {
              const attrText = $d(el).text().trim();
              if (attrText && !attributes.includes(attrText)) {
                attributes.push(attrText);
                // Check for availability in housing attributes too
                if (attrText.toLowerCase().includes("available")) {
                  extractedAvailableDateText = normalizeDateWithCurrentYear(
                    attrText.replace(/available/i, "").trim()
                  );
                }
              }
            });

            // Additional availability date extraction from common patterns in post text
            if (!extractedAvailableDateText && rawText) {
              const availabilityPatterns = [
                /available\s+(?:on\s+)?([a-zA-Z]+\s+\d{1,2}(?:st|nd|rd|th)?(?:\s+\d{4})?)/i,
                /move[\s-]?in\s+(?:date\s+)?(?:on\s+)?([a-zA-Z]+\s+\d{1,2}(?:st|nd|rd|th)?(?:\s+\d{4})?)/i,
                /(?:starting|from)\s+([a-zA-Z]+\s+\d{1,2}(?:st|nd|rd|th)?(?:\s+\d{4})?)/i,
                /available\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i,
              ];

              for (const pattern of availabilityPatterns) {
                const match = rawText.match(pattern);
                if (match && match[1]) {
                  extractedAvailableDateText = normalizeDateWithCurrentYear(
                    match[1].trim()
                  );
                  logger.info(
                    `[CraigslistScraper] Found availability date in text: ${extractedAvailableDateText}`
                  );
                  break;
                }
              }
            }
          }

          if (attributes.length > 0) {
            logger.info(
              `[CraigslistScraper] Extracted ${
                attributes.length
              } attributes from ${rawItem.url}: ${attributes.join(", ")}`
            );
          }

          // Extract JSON-LD data
          const ldJsonScript = $d(
            'script[type="application/ld+json"]#ld_posting_data'
          ).html();
          if (ldJsonScript) {
            try {
              jsonData = JSON.parse(ldJsonScript);
              logger.debug(
                `[CraigslistScraper] Successfully parsed JSON-LD data from ${rawItem.url}`
              );
            } catch (e) {
              logger.warn(
                `[CraigslistScraper] Error parsing JSON-LD from ${
                  rawItem.url
                }: ${(e as Error).message}`
              );
            }
          }

          // Extract description
          const postingBodyElement = $d("#postingbody");
          if (postingBodyElement.length > 0) {
            rawHtml = (postingBodyElement.html() || "")
              .replace(
                /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
                ""
              )
              .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
              .replace(
                /<div class="print-information print-qrcode-container">[\s\S]*?<\/div>/i,
                ""
              )
              .replace(/QR Code Link to This Post/gi, "")
              .replace(/\s\s+/g, " ")
              .trim();
            rawText = postingBodyElement
              .text()
              .replace(/QR Code Link to This Post/gi, "")
              .replace(/\s\s+/g, " ")
              .trim();
          } else {
            logger.warn(
              `[CraigslistScraper] #postingbody not found on ${rawItem.url}. Trying body.`
            );
            rawHtml = ($d("body").html() || "")
              .replace(
                /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
                ""
              )
              .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
              .replace(/\s\s+/g, " ")
              .trim()
              .substring(0, 10000);
            rawText = ($d("body").text() || "")
              .replace(/\s\s+/g, " ")
              .trim()
              .substring(0, 7000);
          }

          // Extract images using the sophisticated logic from the original service
          const allFoundImageSources: {
            url: string;
            sourceContext: "imgList" | "thumbLink" | "genericImg";
          }[] = [];

          // 1. Extract from 'var imgList' (High Priority)
          $d("script").each((_idx, el) => {
            const scriptContent = $d(el).html();
            if (scriptContent && scriptContent.includes("var imgList =")) {
              try {
                const match = scriptContent.match(
                  /var imgList\s*=\s*(\[.*?\]);/
                );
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
                  `[CraigslistScraper] Error parsing imgList: ${
                    (scriptParseError as Error).message
                  }`
                );
              }
            }
          });

          // 2. Extract from common image selectors
          $d(
            ".gallery img, .swipe img, .carousel img, .slider-image img, #imagecol img, .userbody img, figure.iw img, .slide img, .swipe-wrap .slide img, #thumbs a.thumb, .gallerynav a, #postingbody img, [data-imgsrc], [data-src], [data-thumb]"
          ).each((_idx, imgEl) => {
            const $imgElement = $d(imgEl);
            let imageUrl: string | undefined;
            let context: "thumbLink" | "genericImg" = "genericImg";

            if ($imgElement.is("a")) {
              const href = $imgElement.attr("href");
              if (href && href.match(/\.(jpeg|jpg|gif|png)$/i)) {
                imageUrl = href;
                context = "thumbLink";
              } else if ($imgElement.find("img").length > 0) {
                imageUrl =
                  $imgElement.find("img").attr("src") ||
                  $imgElement.find("img").attr("data-src");
              }
            } else {
              imageUrl =
                $imgElement.attr("src") ||
                $imgElement.attr("data-src") ||
                $imgElement.attr("data-imgsrc") ||
                $imgElement.attr("data-thumb");
            }

            if (imageUrl && imageUrl.startsWith("url(")) {
              imageUrl = imageUrl
                .replace(/^url\(['"]?/, "")
                .replace(/['"]?\)$/, "");
            }

            // Resolve relative URLs
            if (imageUrl) {
              if (
                !imageUrl.startsWith("http") &&
                !imageUrl.startsWith("data:")
              ) {
                try {
                  imageUrl = new URL(imageUrl, rawItem.url).toString();
                } catch (e) {
                  imageUrl = undefined;
                }
              } else if (imageUrl.startsWith("//")) {
                try {
                  const base = new URL(rawItem.url);
                  imageUrl = `${base.protocol}${imageUrl}`;
                } catch (e) {
                  imageUrl = undefined;
                }
              }

              if (
                imageUrl &&
                (imageUrl.startsWith("http") ||
                  imageUrl.startsWith("data:image"))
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
            return 2;
          };

          allFoundImageSources.forEach((srcInfo) => {
            const nameMatch = srcInfo.url.match(
              /([a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)+)(?:_\d+x\d+c?)?\.\w+$/
            );
            const baseImageId = nameMatch ? nameMatch[1] : srcInfo.url;

            let currentQualityScore = getResolutionScore(srcInfo.url);
            if (srcInfo.sourceContext === "imgList") currentQualityScore += 10;
            if (srcInfo.sourceContext === "thumbLink") currentQualityScore += 5;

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

          detailPageImages = Array.from(imageQualityMap.values())
            .sort((a, b) => b.qualityScore - a.qualityScore)
            .map((entry) => entry.url);

          logger.info(
            `[CraigslistScraper] Extracted ${detailPageImages.length} images from ${rawItem.url}`
          );

          success = true;
          break;
        } else {
          logger.warn(
            `[CraigslistScraper] Failed to load ${
              rawItem.url
            } (Attempt ${attempt}), status: ${detailRes?.status()}`
          );
        }
      } catch (err: any) {
        logger.error(
          `[CraigslistScraper] Error scraping ${rawItem.url} (Attempt ${attempt}): ${err.message}`,
          { stack: err.stack }
        );
        
        if (attempt === MAX_RETRIES_PER_PAGE) {
          logger.error(
            `[CraigslistScraper] Max retries reached for ${rawItem.url}.`
          );
        } else {
          await delay(RETRY_DELAY_MS * attempt);
        }
      } finally {
        if (page && !page.isClosed()) {
          try {
            await page.close();
          } catch (e) {
            logger.warn(`[CraigslistScraper] Error closing detail page: ${(e as Error).message}`);
          }
        }
        
        if (browser) {
          try {
            await pool.release(browser);
            logger.debug(`[CraigslistScraper] Browser released back to pool after detail fetch`);
          } catch (e) {
            logger.warn(
              `[CraigslistScraper] Error releasing browser to pool: ${(e as Error).message}`
            );
          }
        }
      }
    }

    return {
      post_url: rawItem.url,
      rawHtml,
      rawText,
      images: detailPageImages,
      jsonData,
      attributes,
      scrapedSuccessfully: success,
      extractedPostTime,
      extractedPostTimeText,
      extractedUpdatedTimeText,
      extractedAvailableDateText,
      extractedPrice,
    };
  }

  async normalize(
    detailedItem: DetailedItem,
    feedId: string,
    userId: string,
    sourceCityName: string
  ): Promise<StandardizedListingInput> {
    // This method provides a standardized format for the LLM processing
    // Combines raw item data with detailed scraped content

    // Extract basic info from the URL or use fallbacks
    const urlParts = detailedItem.post_url.split("/");
    const id =
      urlParts[urlParts.length - 1]?.replace(".html", "") ||
      detailedItem.post_url;

    return {
      id,
      url: detailedItem.post_url,
      post_url: detailedItem.post_url,
      title: "Title to be extracted by LLM", // Will be extracted during processing
      description: detailedItem.rawText || detailedItem.rawHtml,
      price: detailedItem.extractedPrice || "", // Use extracted price if available
      location: "", // Will be extracted during processing
      images: detailedItem.images,
      attributes: detailedItem.attributes,
      post_time_iso_scraped: detailedItem.extractedPostTime,
      post_time_text_scraped: detailedItem.extractedPostTimeText,
      updated_time_text_scraped: detailedItem.extractedUpdatedTimeText,
      available_date_hint_scraped: detailedItem.extractedAvailableDateText,
      jsonDataFromDetail: detailedItem.jsonData,
      scrapedSuccessfully: detailedItem.scrapedSuccessfully,
      feedIdForProcessing: feedId,
      userIdForProcessing: userId,
      sourceCityNameForProcessing: sourceCityName,
    };
  }
}
