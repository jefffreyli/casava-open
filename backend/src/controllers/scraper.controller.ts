import { Request, Response, NextFunction, RequestHandler } from "express";
import { scrapeFacebook } from "../services/scraping/facebook/puppeteerScraper.js";
import { fetchService } from "../services/scrape.service.js";
import logger from "../utils/logger.js";
// import { scrapeCraigslist } from "../services/scraping/craigslist/puppeteerScraper2";
import { ListingIntent, ListingSource } from "../types/listing.types.js";
import { prisma } from "../utils/prisma.js";
// import { processListingService } from "../services/processing.service";

export const scraperController = {
  /**
   * Scrapes for listings
   */
  // getAndSaveCraigslistListings: async (req: Request, res: Response) => {
  //   try {
  //     const { location = "seattle", maxListings = 10 } = req.query;

  //     logger.info(
  //       `Starting Craigslist scrape for ${location} with max ${maxListings} listings`
  //     );

  //     // Scrape listings
  //     const listings = await scrapeCraigslist({
  //       location: location as string,
  //       maxListings: Number(maxListings),
  //     });

  //     logger.info(`Successfully scraped ${listings.length} listings`);

  //     // Return success with scraped listings
  //     res.json({
  //       success: true,
  //       scraped: listings.length,
  //       listings: listings,
  //     });
  //   } catch (error) {
  //     logger.error(`Error in Craigslist scraper: ${error}`);
  //     res.status(500).json({
  //       success: false,
  //       error: "Failed to scrape listings",
  //     });
  //   }
  // },

  /**
   * Scrapes Facebook group listings using Apify
   */
  facebookScraperWithApify: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const { groupId, maxPosts } = req.query;

      if (!groupId || typeof groupId !== "string") {
        return res.status(400).json({
          error:
            'Please provide a valid Facebook group ID in the query parameter "groupId"',
        });
      }

      const maxPostsNum = maxPosts ? parseInt(maxPosts as string) : 50;

      logger.info(`Testing Apify Facebook scraper for group: ${groupId}`);
      const listings = await fetchService.scrapeFacebook({
        groupId,
        maxPosts: maxPostsNum,
      });

      res.json({
        success: true,
        count: listings.length,
        data: listings,
      });
    } catch (error) {
      logger.error("Error in Apify Facebook scraper test:", error);
      next(error);
    }
  }) as RequestHandler,
};
