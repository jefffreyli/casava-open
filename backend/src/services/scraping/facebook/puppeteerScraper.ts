import puppeteer from "puppeteer";

interface FacebookListing {
  title: string;
  description: string;
  price?: string;
  location?: string;
  datePosted: string;
  url: string;
}

/**
 * Scrapes housing listings from a Facebook group page using puppeteer
 * @param url - The URL of the Facebook group to scrape
 * @returns An array of housing listings (up to 50)
 */
async function scrapeFacebook(url: string): Promise<FacebookListing[]> {
  const limit = 50;

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();

    // Set viewport to ensure proper rendering
    await page.setViewport({ width: 1280, height: 800 });

    // Navigate to the group page
    await page.goto(url, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });

    // Wait for the posts to load
    await page.waitForSelector('div[role="article"]', { timeout: 10000 });

    // Extract listings
    const listings = await page.evaluate(() => {
      const posts = document.querySelectorAll('div[role="article"]');
      const results: FacebookListing[] = [];

      posts.forEach((post) => {
        try {
          // Extract title (usually in a span with dir="auto")
          const titleElement = post.querySelector('span[dir="auto"]');
          const title = titleElement?.textContent?.trim() || "";

          // Extract description (usually in multiple spans with dir="auto")
          const descriptionElements = post.querySelectorAll('span[dir="auto"]');
          const description = Array.from(descriptionElements)
            .map((el) => el.textContent?.trim())
            .filter((text) => text && text !== title)
            .join("\n");

          // Extract price (look for $ or USD)
          const priceMatch = description.match(/\$[\d,]+/);
          const price = priceMatch ? priceMatch[0] : undefined;

          // Extract location (look for common location indicators)
          const locationMatch = description.match(
            /in\s+([^.,]+)|near\s+([^.,]+)/i
          );
          const location = locationMatch
            ? (locationMatch[1] || locationMatch[2]).trim()
            : undefined;

          // Extract date posted
          const dateElement = post.querySelector('a[href*="/posts/"]');
          const datePosted = dateElement?.textContent?.trim() || "";

          // Get post URL
          const postUrl = dateElement?.getAttribute("href") || "";

          if (title && description) {
            results.push({
              title,
              description,
              price,
              location,
              datePosted,
              url: postUrl.startsWith("http")
                ? postUrl
                : `https://facebook.com${postUrl}`,
            });
          }
        } catch (error) {
          console.error("Error processing post:", error);
        }
      });

      // Return only the first `limit` listings
      return results.slice(0, limit);
    });

    return listings;
  } catch (error) {
    console.error("Error scraping Facebook:", error);
    throw new Error("Failed to scrape Facebook listings");
  } finally {
    await browser.close();
  }
}

export { scrapeFacebook, FacebookListing };
