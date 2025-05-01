import { Request, Response } from "express";
import { processListingWithOllama } from "../services/ollama.service";
import logger from "../utils/logger";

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
        console.log("results", results);
        const processed = await processListingWithOllama(listing);
        results.push(processed);
        logger.info(`Successfully processed listing: ${listing.sourceId}`);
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
