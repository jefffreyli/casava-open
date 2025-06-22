import { Request, Response } from "express";
import { processListingService } from "../services/processing/processing.service.js";
import logger from "../utils/logger.js";

/**
 * Processes the request to standardize scraped listings and
 * returns a response with the standardized listings
 * @param req - The request object
 * @param res - The response object
 */
export async function processScrapedListings(
  req: Request,
  res: Response
): Promise<void> {
  logger.info("Processing request received", {
    path: req.path,
    method: req.method,
    body: req.body,
  });

  try {
    const { listings } = req.body;

    if (!listings) {
      logger.warn("No listings provided in request body");
      res
        .status(400)
        .json({ error: "Request body must contain a 'listings' array" });
      return;
    }

    if (!Array.isArray(listings)) {
      logger.warn("Listings is not an array", { listings });
      res
        .status(400)
        .json({ error: "Request body must contain a 'listings' array" });
      return;
    }

    const results = [];
    for (const listing of listings) {
      try {
        const processed = await processListingService(listing);
        results.push(processed);
      } catch (error) {
        logger.error(`Failed to process listing: ${listing.sourceId}`, {
          error,
        });
        results.push({
          error: `Failed to process listing ${listing.sourceId}`,
          original: listing,
        });
      }
    }

    res.status(200).json({ results });
  } catch (error) {
    logger.error("Failed to process listings", { error });
    res.status(500).json({ error: "Internal server error" });
  }
}
