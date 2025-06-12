import puppeteer, { Browser, Page } from "puppeteer";
import * as cheerio from "cheerio";
import logger from "../../../utils/logger.js";
import {
  BRIGHTDATA_WEBSOCKET_URL,
  CL_SEARCH_PAGE_FETCH_TIMEOUT_MS,
} from "../constants.js";
import { CraigslistRawItem } from "../types.js";

export async function fetchAndParseCraigslistSearchResults(
  searchPageUrl: string,
  feedIdForLogging: string,
  maxItemsToParse?: number
): Promise<CraigslistRawItem[]> {
  let browser: Browser | null = null;
  logger.info(
    `[CraigslistSearchParser][Feed:${feedIdForLogging}] Fetching search results from: ${searchPageUrl}.`
  );

  if (!BRIGHTDATA_WEBSOCKET_URL) {
    throw new Error(
      "BrightData WebSocket URL is not configured for Craigslist search parsing."
    );
  }

  try {
    browser = await puppeteer.connect({
      browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
      defaultViewport: null,
    });
    const page: Page = await browser.newPage();
    await page.setDefaultNavigationTimeout(CL_SEARCH_PAGE_FETCH_TIMEOUT_MS);

    const response = await page.goto(searchPageUrl, {
      waitUntil: "networkidle0",
    });

    if (!response || !response.ok()) {
      throw new Error(
        `Failed to load search page ${searchPageUrl}, status: ${response?.status()}`
      );
    }

    const htmlContent = await page.content();
    await page.close();

    const $ = cheerio.load(htmlContent);
    const items: CraigslistRawItem[] = [];
    const listingElements = $(
      "li.cl-search-result, div.cl-search-result, li.cl-static-search-result, .result-row, .gallery-card, .posting-result"
    );
    const elementsToProcess = maxItemsToParse
      ? listingElements.slice(0, maxItemsToParse)
      : listingElements;

    elementsToProcess.each((_idx, el) => {
      const $el = $(el);
      const post_url = $el
        .find("a.posting-title, .title a, a.cl-search-result-title")
        .first()
        .attr("href");
      const title = $el
        .find("a.posting-title, .title a, a.cl-search-result-title")
        .first()
        .text()
        .trim();

      if (!title || !post_url) {
        return;
      }

      items.push({
        id: $el.attr("data-pid") || post_url,
        title,
        post_url,
        initialDescription: $el
          .find(".posting-body .ilia-reset-font")
          .text()
          .trim(),
        postDateISO: $el.find("time[datetime]").attr("datetime"),
        scrapedPostDateText: $el.find("time.timeago").text().trim(),
        priceStr: $el
          .find(".price, .priceinfo, .cl-price")
          .first()
          .text()
          .trim(),
        locationText: $el
          .find(".meta-hood, .location, .cl-location")
          .first()
          .text()
          .trim()
          .replace(/[()]/g, ""),
        searchPageImages: $el
          .find(".cl-gallery-image img, .slide img")
          .map((_, img) => $(img).attr("src"))
          .get(),
      });
    });

    logger.info(
      `[CraigslistSearchParser][Feed:${feedIdForLogging}] Successfully parsed ${items.length} items.`
    );
    return items;
  } catch (error) {
    logger.error(
      `[CraigslistSearchParser][Feed:${feedIdForLogging}] Error fetching or parsing search results: ${
        (error as Error).message
      }`
    );
    throw error;
  } finally {
    if (browser?.isConnected()) {
      await browser.disconnect();
    }
  }
}
