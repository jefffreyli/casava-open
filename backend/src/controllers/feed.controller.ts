// backend/src/controllers/feed.controller.ts
import { Request, Response, NextFunction } from "express";
import * as feedService from "../services/feed.service.js";
import logger from "../utils/logger.js";
import { FeedCreateDTO, FeedUpdateDTO } from "../types/feed.types.js";

export async function createNewFeed(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      logger.warn(
        "[FeedController] Unauthorized attempt to create feed: No userId found in req.user."
      );
      return res
        .status(401)
        .json({ error: "Unauthorized: User not authenticated." });
    }

    const { name, destination } = req.body as FeedCreateDTO;

    if (!name || typeof name !== "string" || name.trim() === "") {
      logger.warn(
        `[FeedController] Bad request to create feed for user ${userId}: 'name' is missing or invalid.`
      );
      return res.status(400).json({
        error: "Missing or invalid 'name' field for the feed alias.",
      });
    }
    if (!destination || typeof destination !== "string") {
      logger.warn(
        `[FeedController] Bad request to create feed for user ${userId}: 'destination' is missing or invalid.`
      );
      return res.status(400).json({
        error: "Missing or invalid 'destination' field.",
      });
    }

    logger.info(
      `[FeedController] User ${userId} is creating new feed. Name: "${name}", Destination: ${destination}`
    );

    // Use createCityFeeds to check for existing feeds and share them
    const result = await feedService.createCityFeeds(
      name.trim(),
      destination,
      userId
    );

    if (result.isNewCity) {
      logger.info(
        `[FeedController] New city feeds created for "${destination}". User ${userId} now has access to ${result.feeds.length} feeds.`
      );
      
      // Return 202 for new feeds being processed
      return res.status(202).json({
        message: "Feed creation initiated. Initial listings are being processed in the background.",
        feeds: result.feeds.map(feed => ({
          id: feed.id,
          name: feed.name,
          url: feed.url,
          userId: feed.userId,
          sourceId: feed.sourceId,
          createdAt: feed.createdAt,
          updatedAt: feed.updatedAt,
          initialScrapeStatus: feed.initialScrapeStatus,
          initialScrapeProgress: feed.initialScrapeProgress,
          initialScrapeMessage: feed.initialScrapeMessage,
        })),
        feed: result.feeds[0], // Backward compatibility
        isNewCity: true
      });
    } else {
      logger.info(
        `[FeedController] User ${userId} now has access to existing feeds for "${destination}". Found ${result.feeds.length} feeds with ${result.listings.length} recent listings.`
      );
      
      // Return 200 for existing feeds with immediate data
      return res.status(200).json({
        message: `Access granted to existing feeds for ${destination}. ${result.listings.length} recent listings available.`,
        feeds: result.feeds.map(feed => ({
          id: feed.id,
          name: feed.name,
          url: feed.url,
          userId: feed.userId,
          sourceId: feed.sourceId,
          createdAt: feed.createdAt,
          updatedAt: feed.updatedAt,
          initialScrapeStatus: feed.initialScrapeStatus || "COMPLETED", // Existing feeds are completed
          initialScrapeProgress: feed.initialScrapeProgress,
          initialScrapeMessage: feed.initialScrapeMessage,
        })),
        feed: result.feeds[0], // Backward compatibility  
        isNewCity: false,
        existingListings: result.listings.length
      });
    }
  } catch (error) {
    logger.error(
      `[FeedController] Error creating feed for user ${
        req.user?.id || "unknown"
      }: ${(error as Error).message}`,
      { stack: (error as Error).stack, body: req.body }
    );
    next(error);
  }
}

export async function getFeed(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      logger.warn(
        `[FeedController] Unauthorized attempt to get feed details: No userId.`
      );
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { feedId } = req.params;
    if (!feedId) {
      logger.warn(
        `[FeedController] Bad request to get feed for user ${userId}: 'feedId' is missing.`
      );
      return res.status(400).json({ error: "Feed ID is required." });
    }

    logger.debug(
      `[FeedController] User ${userId} fetching feed details for ID: ${feedId}.`
    );
    const feed = await feedService.getFeedById(feedId, userId);

    if (!feed) {
      logger.warn(
        `[FeedController] Feed ID ${feedId} not found or not authorized for user ${userId}.`
      );
      return res
        .status(404)
        .json({ error: "Feed not found or not authorized." });
    }

    logger.info(
      `[FeedController] Successfully fetched feed ID ${feed.id} for user ${userId}.`
    );
    return res.json(feed); // This will include the initialScrapeStatus fields
  } catch (error) {
    logger.error(
      `[FeedController] Error getting feed ${req.params.feedId} for user ${
        req.user?.id || "unknown"
      }: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    next(error);
  }
}

export async function updateFeed( // Renamed from updateUserFeed to align with service
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      logger.warn(
        `[FeedController] Unauthorized attempt to update feed: No userId.`
      );
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { feedId } = req.params;
    // Explicitly cast to allow cronEnabled and cronSchedule which might not be in FeedUpdateDTO
    const updatePayload = req.body as FeedUpdateDTO & {
      cronEnabled?: boolean;
      cronSchedule?: string;
    };

    if (!feedId) {
      logger.warn(
        `[FeedController] Bad request to update feed for user ${userId}: 'feedId' is missing.`
      );
      return res.status(400).json({ error: "Feed ID is required for update." });
    }
    if (Object.keys(updatePayload).length === 0) {
      logger.warn(
        `[FeedController] Bad request to update feed ${feedId} for user ${userId}: Empty payload.`
      );
      return res.status(400).json({ error: "Update payload cannot be empty." });
    }

    logger.info(
      `[FeedController] User ${userId} updating feed ID: ${feedId} with payload: ${JSON.stringify(
        updatePayload
      )}`
    );
    const updatedFeed = await feedService.updateFeed(
      feedId,
      userId,
      updatePayload
    );

    if (!updatedFeed) {
      logger.warn(
        `[FeedController] Feed ID ${feedId} not found or not authorized for update by user ${userId}.`
      );
      return res
        .status(404)
        .json({ error: "Feed not found or not authorized for update." });
    }

    logger.info(
      `[FeedController] Successfully updated feed ID ${updatedFeed.id} for user ${userId}.`
    );
    return res.json(updatedFeed);
  } catch (error) {
    logger.error(
      `[FeedController] Error updating feed ${req.params.feedId} for user ${
        req.user?.id || "unknown"
      }: ${(error as Error).message}`,
      { stack: (error as Error).stack, body: req.body }
    );
    next(error);
  }
}

export async function getUserFeeds( // Renamed from getAllUserFeeds
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      logger.warn(
        `[FeedController] Unauthorized attempt to get user feeds: No userId.`
      );
      return res.status(401).json({ error: "Unauthorized" });
    }

    logger.debug(`[FeedController] Fetching all feeds for user ID: ${userId}.`);
    const feeds = await feedService.getUserFeeds(userId);
    logger.info(
      `[FeedController] Successfully fetched ${feeds.length} feeds for user ${userId}.`
    );
    return res.json(feeds); // This will include initialScrapeStatus fields
  } catch (error) {
    logger.error(
      `[FeedController] Error getting feeds for user ${
        req.user?.id || "unknown"
      }: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    next(error);
  }
}

export async function deleteFeed( // Renamed from deleteUserFeed
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      logger.warn(
        `[FeedController] Unauthorized attempt to delete feed: No userId.`
      );
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { feedId } = req.params;
    if (!feedId) {
      logger.warn(
        `[FeedController] Bad request to delete feed for user ${userId}: 'feedId' is missing.`
      );
      return res
        .status(400)
        .json({ error: "Feed ID is required for deletion." });
    }

    logger.info(
      `[FeedController] User ${userId} attempting to delete feed ID: ${feedId}.`
    );
    const success = await feedService.deleteFeed(feedId, userId);

    if (!success) {
      logger.warn(
        `[FeedController] Feed ID ${feedId} not found or not authorized for deletion by user ${userId}.`
      );
      return res
        .status(404)
        .json({ error: "Feed not found or not authorized for deletion." });
    }

    logger.info(
      `[FeedController] Successfully deleted feed ID ${feedId} for user ${userId}.`
    );
    return res.status(204).send();
  } catch (error) {
    logger.error(
      `[FeedController] Error deleting feed ${req.params.feedId} for user ${
        req.user?.id || "unknown"
      }: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    next(error);
  }
}

export const feedController = {
  createNewFeed,
  getFeedDetails: getFeed,
  updateUserFeed: updateFeed,
  getAllUserFeeds: getUserFeeds,
  deleteUserFeed: deleteFeed,
};
