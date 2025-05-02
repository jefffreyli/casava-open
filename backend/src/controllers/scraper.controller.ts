import { Request, Response, NextFunction, RequestHandler } from "express";
import { scrapeFacebook } from "../services/scraping/facebook/puppeteerScraper";
import { fetchService } from "../services/scrape.service";
import logger from "../utils/logger";

export const scraperController = {
  /**
   * Scrapes Facebook group listings with puppeteer
   */
  facebookScraperWithPuppeteer: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const { groupUrl } = req.query;

      if (!groupUrl || typeof groupUrl !== "string") {
        return res.status(400).json({
          error:
            'Please provide a valid Facebook group URL in the query parameter "groupUrl"',
        });
      }

      logger.info(`Testing Facebook scraper with URL: ${groupUrl}`);
      const listings = await scrapeFacebook(groupUrl);

      res.json({
        success: true,
        count: listings.length,
        data: listings,
      });
    } catch (error) {
      logger.error("Error in Facebook scraper test:", error);
      next(error);
    }
  }) as RequestHandler,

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
