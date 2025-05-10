import { Request, Response } from "express";
import crypto from "crypto";
import puppeteer, { Browser, Page } from "puppeteer";
import * as cheerio from "cheerio";

const BRIGHTDATA_WEBSOCKET_URL = process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;

interface CacheEntry {
  xml: string;
  timestamp: number;
}
const rssCache = new Map<string, CacheEntry>();
const CACHE_DURATION_MS = 15 * 60 * 1000; // 15 minutes

interface FeedStoreEntry {
  baseCraigslistUrl: string;
  createdAt: number;
}
const feedStore: Record<string, FeedStoreEntry> = {};

setInterval(() => {
  const now = Date.now();
  for (const [feedId, entry] of Object.entries(feedStore)) {
    if (now - entry.createdAt > 24 * 60 * 60 * 1000) {
      delete feedStore[feedId];
      rssCache.delete(feedId);
      console.log(`[TTL Cleanup] Removed stale feed: ${feedId}`);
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
      res.status(400).json({ error: "Invalid Craigslist search URL" });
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
    console.error("Create feed error:", error);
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
  const safeMessage = message.replace(
    /[<>&'"]/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[
        c
      ] || c)
  );
  const errorXml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Error Generating Feed</title>${
    baseLink ? `<link>${baseLink}</link>` : ""
  }<description>${safeMessage}</description><item><title>${code} Error</title><description>${safeMessage}</description><pubDate>${new Date().toUTCString()}</pubDate><guid isPermaLink="false">${
    baseLink || "error"
  }#${code}-${new Date().getTime()}</guid></item></channel></rss>`;
  res
    .set("Content-Type", "application/rss+xml; charset=utf-8")
    .status(code)
    .send(errorXml);
}

export const getRssFeed = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { feedId } = req.params;

  if (!BRIGHTDATA_WEBSOCKET_URL) {
    console.error(`[Feed: ${feedId}] BrightData URL not configured.`);
    return sendError(res, 500, "Service configuration error.");
  }

  const feedEntry = feedStore[feedId];
  if (!feedEntry) {
    return sendError(res, 404, "Feed not found.");
  }

  const { baseCraigslistUrl, createdAt } = feedEntry;

  const cached = rssCache.get(feedId);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION_MS) {
    console.log(
      `[Feed: ${feedId}] Serving from cache. Source: ${baseCraigslistUrl}`
    );
    return sendXml(res, cached.xml);
  }

  console.log(
    `[Feed: ${feedId}] Connecting to BrightData for HTML: ${baseCraigslistUrl}`
  );
  let browser: Browser | null = null;
  try {
    browser = await puppeteer.connect({
      browserWSEndpoint: BRIGHTDATA_WEBSOCKET_URL,
      defaultViewport: null,
    });
    console.log(`[Feed: ${feedId}] Connected to BrightData.`);
    const page: Page = await browser.newPage();
    console.log(`[Feed: ${feedId}] New page created.`);
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Safari/537.36"
    );

    console.log(`[Feed: ${feedId}] Navigating to ${baseCraigslistUrl}`);
    const response = await page.goto(baseCraigslistUrl, {
      waitUntil: "networkidle0",
      timeout: 60000,
    });

    if (!response) {
      throw new Error("No response from Craigslist page via BrightData.");
    }

    const responseStatus = response.status();
    const htmlContent = await page.content();
    console.log(
      `[Feed: ${feedId}] Navigation response status: ${responseStatus}`
    );
    console.log(
      `[Feed: ${feedId}] HTML content fetched. Length: ${htmlContent.length}`
    );

    // Uncomment to log snippet for debugging selectors:
    // const logHtmlSnippet = htmlContent.substring(0, 30000);
    // console.log(`[Feed: ${feedId}] Fetched HTML Snippet (first 30000 chars):\n${logHtmlSnippet}\n--- End HTML ---`);

    if (!response.ok()) {
      throw new Error(
        `Craigslist page (via BrightData) returned HTTP ${responseStatus}. Content: ${htmlContent.substring(
          0,
          500
        )}`
      );
    }

    console.log(
      `[Feed: ${feedId}] Parsing HTML content for ${baseCraigslistUrl}`
    );
    const $ = cheerio.load(htmlContent);
    let itemsXml = "";

    // Primary selector targeting the static list structure seen in your logs
    let listingElements = $(
      "ol.cl-static-search-results > li.cl-static-search-result"
    );
    console.log(
      `[Feed: ${feedId}] Found ${listingElements.length} items using 'ol.cl-static-search-results > li.cl-static-search-result'`
    );

    // Fallback selectors for common dynamic list structures if the static one isn't found or is empty
    if (listingElements.length === 0) {
      const dynamicSelectors =
        "div.cl-search-result, li.cl-search-result, .gallery-card"; // Exclude .result-row for now if static is primary
      listingElements = $(dynamicSelectors);
      console.log(
        `[Feed: ${feedId}] Fallback: Found ${listingElements.length} items using '${dynamicSelectors}'`
      );
    }

    listingElements.each((index, element) => {
      const $el = $(element);

      let title: string | undefined;
      let link: string | undefined;
      let price: string | undefined;
      let locationText: string | undefined;
      let postDateISO: string | undefined;

      // Try selectors for static structure first (based on your provided HTML)
      const staticLinkAnchor = $el.find("a").first();
      title = staticLinkAnchor.find("div.title").text().trim();
      link = staticLinkAnchor.attr("href");
      price = staticLinkAnchor.find("div.details div.price").text().trim();
      locationText = staticLinkAnchor
        .find("div.details div.location")
        .text()
        .trim()
        .replace(/[()]/g, "");

      // If static selectors failed, try common dynamic ones (more general)
      if (!title || !link) {
        const titleAnchor = $el
          .find(
            'a.posting-title-link, a.cl-app-anchor[data-qa-id="posting-title-link"], h3.posting-title a'
          )
          .first();
        title = titleAnchor.text().trim();
        link = titleAnchor.attr("href");
        if (!price)
          price = $el
            .find("span.priceinfo, span.posting-price")
            .first()
            .text()
            .trim();
        if (!locationText)
          locationText = $el
            .find(
              "span.supertitle, .posting-search-location small, span.meta-hood"
            )
            .first()
            .text()
            .trim()
            .replace(/[()]/g, "");
      }

      if (link && !link.startsWith("http")) {
        try {
          const base = new URL(baseCraigslistUrl);
          link = new URL(link, base).toString();
        } catch (e) {
          console.warn(
            `[Feed: ${feedId}] Item ${
              index + 1
            }: Could not resolve relative link: ${link}`
          );
          link = undefined;
        }
      }

      postDateISO = $el.find("time[datetime]").attr("datetime"); // Common for both static and dynamic
      const postDate = postDateISO
        ? new Date(postDateISO).toUTCString()
        : new Date().toUTCString();

      let description = title || "No title";
      if (price) description += ` - Price: ${price}`;
      if (locationText) description += ` (Location: ${locationText})`;
      description += ` | Posted: ${new Date(postDate).toLocaleDateString()}`;

      console.log(
        `[Feed: ${feedId}] Item ${
          index + 1
        }: Title='${title}', Link='${link}', Price='${price}', Location='${locationText}'`
      );

      if (title && link) {
        itemsXml += `
  <item>
    <title><![CDATA[${title}]]></title>
    <link>${link}</link>
    <description><![CDATA[${description}]]></description>
    <pubDate>${postDate}</pubDate>
    <guid isPermaLink="true">${link}</guid>
  </item>`;
      } else {
        console.log(
          `[Feed: ${feedId}] Skipped item ${
            index + 1
          } due to missing title or link.`
        );
      }
    });

    if (!itemsXml) {
      itemsXml = `<item><title>No listings parsed from HTML on ${baseCraigslistUrl}</title><link>${baseCraigslistUrl}</link><description>Could not parse listings. Selectors may need an update, page was empty, or content structure was unexpected. Check server logs and the HTML snippet.</description><pubDate>${new Date().toUTCString()}</pubDate><guid isPermaLink="false">${baseCraigslistUrl}#nohtmlitems</guid></item>`;
    }

    const rssOutputXml = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Craigslist HTML Feed: ${baseCraigslistUrl}</title>
  <link>${baseCraigslistUrl}</link>
  <description>RSS feed generated from HTML of ${baseCraigslistUrl} via BrightData</description>
  <atom:link href="${req.protocol}://${req.get("host")}${
      req.originalUrl
    }" rel="self" type="application/rss+xml" />
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  <pubDate>${new Date(createdAt).toUTCString()}</pubDate>
  <ttl>${Math.round(CACHE_DURATION_MS / (60 * 1000))}</ttl> 
  ${itemsXml}
</channel>
</rss>`;

    rssCache.set(feedId, { xml: rssOutputXml, timestamp: Date.now() });
    console.log(
      `[Feed: ${feedId}] Successfully parsed HTML and cached RSS feed.`
    );
    return sendXml(res, rssOutputXml);
  } catch (error) {
    let errMsg = "Failed to retrieve or parse HTML feed via BrightData.";
    if (error instanceof Error) errMsg = error.message;
    console.error(
      `[Feed: ${feedId}] Scraping HTML error for ${baseCraigslistUrl}:`,
      error
    );
    return sendError(
      res,
      500,
      `Scraping HTML error: ${errMsg}`,
      baseCraigslistUrl
    );
  } finally {
    if (browser) {
      try {
        const pages = await browser.pages();
        await Promise.all(
          pages.map(async (p: Page) => {
            if (!p.isClosed()) await p.close();
          })
        );
        await browser.disconnect();
        console.log(`[Feed: ${feedId}] Disconnected from BrightData browser.`);
      } catch (disconnectError) {
        let disErrMsg = "Unknown browser disconnect error.";
        if (disconnectError instanceof Error)
          disErrMsg = disconnectError.message;
        console.error(
          `[Feed: ${feedId}] Disconnect error: ${disErrMsg}`,
          disconnectError
        );
      }
    }
  }
};
