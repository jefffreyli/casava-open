import puppeteer, { Browser, Page } from "puppeteer";
import * as cheerio from "cheerio";
import logger from "../../../utils/logger.js";
import {
  BRIGHTDATA_WEBSOCKET_URL,
  CL_DETAIL_PAGE_FETCH_TIMEOUT_MS,
  MAX_RETRIES_PER_PAGE,
  RETRY_DELAY_MS,
} from "../constants.js";
import { deduplicateImages } from "../image-utils.js";
import { CraigslistScrapedDetail } from "../types.js";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function scrapeCraigslistDetailPage(
  itemUrl: string,
  feedIdForLogging: string
): Promise<CraigslistScrapedDetail> {
  let browser: Browser | null = null;
  logger.info(
    `[CraigslistDetailScraper][Feed:${feedIdForLogging}] Scraping detail page: ${itemUrl}`
  );

  if (!BRIGHTDATA_WEBSOCKET_URL) {
    throw new Error(
      "BrightData WebSocket URL is not configured for Craigslist detail scraping."
    );
  }

  for (let attempt = 1; attempt <= MAX_RETRIES_PER_PAGE; attempt++) {
    try {
      browser = await puppeteer.connect({
        browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
        defaultViewport: null,
      });
      const page: Page = await browser.newPage();
      await page.setDefaultNavigationTimeout(CL_DETAIL_PAGE_FETCH_TIMEOUT_MS);

      await page.goto(itemUrl, { waitUntil: "domcontentloaded" });
      const detailHtml = await page.content();
      await page.close();

      const $d = cheerio.load(detailHtml);

      const rawHtmlDescription = $d("#postingbody").html() || "";
      const rawTextDescription = $d("#postingbody")
        .text()
        .replace(/QR Code Link to This Post/gi, "")
        .trim();

      const allImageSources = $d(".gallery img, .swipe img, #thumbs a")
        .map((_, el) => {
          const $el = $d(el);
          return $el.is("a")
            ? $el.attr("href")
            : $el.attr("src") || $el.attr("data-src");
        })
        .get()
        .filter(Boolean) as string[];

      return {
        post_url: itemUrl,
        rawHtmlDescription,
        rawTextDescription,
        detailPageImages: deduplicateImages(allImageSources),
        jsonDataFromDetail: JSON.parse(
          $d('script[type="application/ld+json"]#ld_posting_data').html() ||
            "{}"
        ),
        scrapedSuccessfully: true,
        extractedPostTime: $d("header.dateReplyBar time.date.timeago[datetime]")
          .first()
          .attr("datetime"),
        extractedPostTimeText: `posted: ${$d(
          "header.dateReplyBar time.date.timeago"
        )
          .first()
          .text()
          .trim()}`,
      };
    } catch (err) {
      logger.error(
        `[CraigslistDetailScraper][Feed:${feedIdForLogging}] Error on attempt ${attempt} for ${itemUrl}: ${
          (err as Error).message
        }`
      );
      if (attempt === MAX_RETRIES_PER_PAGE) throw err;
      await delay(RETRY_DELAY_MS * attempt);
    } finally {
      if (browser?.isConnected()) {
        await browser.disconnect();
      }
    }
  }

  // This part should not be reachable if the loop throws on max retries.
  return {
    post_url: itemUrl,
    rawHtmlDescription: "",
    rawTextDescription: "",
    detailPageImages: [],
    jsonDataFromDetail: {},
    scrapedSuccessfully: false,
  };
}
