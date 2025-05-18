// backend/src/controllers/feed.controller.ts
import { Request, Response, NextFunction, RequestHandler } from "express";
import * as feedService from "../services/feed.service.js";
import logger from "../utils/logger.js";
import { FeedCreateDTO, FeedUpdateDTO } from "../types/feed.types.js"; // Using DTO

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

    // Use the DTO for request body validation/typing if preferred, or directly access properties
    const { name, craigslistUrl } = req.body as FeedCreateDTO;

    if (!name || typeof name !== "string" || name.trim() === "") {
      logger.warn(
        `[FeedController] Bad request to create feed for user ${userId}: 'name' is missing or invalid.`
      );
      return res.status(400).json({
        error: "Missing or invalid 'name' field for the feed alias.",
      });
    }
    if (
      !craigslistUrl ||
      typeof craigslistUrl !== "string" ||
      !craigslistUrl.startsWith("http")
    ) {
      logger.warn(
        `[FeedController] Bad request to create feed for user ${userId}: 'craigslistUrl' is missing or invalid.`
      );
      return res.status(400).json({
        error: "Missing or invalid 'craigslistUrl' field.",
      });
    }

    logger.info(
      `[FeedController] User ${userId} is creating new feed. Name: "${name}", URL: ${craigslistUrl}`
    );

    // Call the updated service function, now passing the 'name' (alias)
    const { feed, listings } = await feedService.createFeed(
      name.trim(), // Pass the trimmed name
      craigslistUrl,
      userId
    );

    logger.info(
      `[FeedController] Successfully created feed ID ${feed.id} for user ${userId}. Initial listings count: ${listings.length}.`
    );


    return res.status(201).json({
      message:
        "Feed created successfully and initial listings are being processed.",
      feed: {
        id: feed.id,
        name: feed.name,
        url: feed.url,
        userId: feed.userId,
        sourceId: feed.sourceId,
        createdAt: feed.createdAt,
        updatedAt: feed.updatedAt,
      },
      listings: listings.map((l) => ({
        // Map listings to a client-friendly format if needed
        id: l.id,
        title: l.title,
        price: l.price,
        postUrl: l.postUrl,
        // include other relevant fields
      })),
    });
  } catch (error) {
    logger.error(
      `[FeedController] Error creating feed for user ${req.user?.id || "unknown"}: ${(error as Error).message}`,
      { stack: (error as Error).stack, body: req.body }
    );
    // Pass to the centralized error handler, or handle specific errors here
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
    return res.json(feed);
  } catch (error) {
    logger.error(
      `[FeedController] Error getting feed ${req.params.feedId} for user ${req.user?.id || "unknown"}: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    next(error);
  }
}

export async function updateFeed(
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
    const updatePayload = req.body as FeedUpdateDTO; // Use DTO for typing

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
      `[FeedController] User ${userId} updating feed ID: ${feedId} with payload: ${JSON.stringify(updatePayload)}`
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
      `[FeedController] Error updating feed ${req.params.feedId} for user ${req.user?.id || "unknown"}: ${(error as Error).message}`,
      { stack: (error as Error).stack, body: req.body }
    );
    next(error);
  }
}

export async function getUserFeeds(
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
    return res.json(feeds); // Consider transforming
  } catch (error) {
    logger.error(
      `[FeedController] Error getting feeds for user ${req.user?.id || "unknown"}: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    next(error);
  }
}

export async function deleteFeed(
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
    return res.status(204).send(); // No content on successful deletion
  } catch (error) {
    logger.error(
      `[FeedController] Error deleting feed ${req.params.feedId} for user ${req.user?.id || "unknown"}: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    next(error);
  }
}

// Grouping controller functions for export, similar to your existing pattern
export const feedController = {
  createNewFeed,
  getFeedDetails: getFeed, // Renaming for clarity to match route, or keep as getFeed
  updateUserFeed: updateFeed, // Renaming for clarity
  getAllUserFeeds: getUserFeeds, // Renaming for clarity
  deleteUserFeed: deleteFeed, // Renaming for clarity
};
