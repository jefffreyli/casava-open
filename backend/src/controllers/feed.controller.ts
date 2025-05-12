// backend/src/controllers/feed.controller.ts
import { Request, Response, NextFunction, RequestHandler } from "express";
import { feedService } from "../services/feed.service";
import logger from "../utils/logger";
import { RssFeedCreateDTO, RssFeedUpdateDTO } from "../types/feed.types"; // Ensure this DTO doesn't require userId

// Define a type for the payload coming from the client for creating a feed
interface FeedCreationClientPayload {
  name: string;
  craigslistUrl: string;
  sourceType?: string;
}

export const feedController = {
  createNewFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const authenticatedUserCuid = req.backendUser?.id;

    if (!authenticatedUserCuid) {
      logger.warn(
        `[FEED CONTROLLER] createNewFeed - User not authenticated. Token might be missing or invalid.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated via backend token" });
    }

    const { name, craigslistUrl, sourceType } =
      req.body as FeedCreationClientPayload;

    if (!name || !craigslistUrl) {
      logger.warn(
        "[FEED CONTROLLER] createNewFeed - Missing required fields: name or craigslistUrl",
        { body: req.body }
      );
      return res
        .status(400)
        .json({ error: "Missing required fields: name, craigslistUrl" });
    }

    try {
      const feedPayloadForService = {
        name,
        craigslistUrl,
        sourceType,
      };

      const newFeed = await feedService.createFeed(
        feedPayloadForService,
        authenticatedUserCuid // Pass the CUID from the token
      );
      logger.info(
        `[FEED CONTROLLER] Feed created successfully with ID ${newFeed.id} for user ${authenticatedUserCuid}`
      );
      res.status(201).json(newFeed);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in createNewFeed controller for user ${authenticatedUserCuid}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  getAllUserFeeds: (async (req: Request, res: Response, next: NextFunction) => {
    const authenticatedUserId = req.backendUser?.id;

    if (!authenticatedUserId) {
      logger.warn(
        `[FEED CONTROLLER] getAllUserFeeds - User not authenticated. Token might be missing or invalid.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated via backend token" });
    }

    try {
      const feeds = await feedService.getUserFeeds(authenticatedUserId);
      logger.info(
        `[FEED CONTROLLER] Fetched ${feeds.length} feeds for user ${authenticatedUserId}`
      );
      return res.status(200).json(feeds);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in getAllUserFeeds controller for user ${authenticatedUserId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  getFeedDetails: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    const authenticatedUserId = req.backendUser?.id;

    if (!authenticatedUserId) {
      logger.warn(`[FEED CONTROLLER] getFeedDetails - User not authenticated.`);
      return res
        .status(401)
        .json({ error: "User not authenticated via backend token" });
    }

    try {
      const feed = await feedService.getFeedById(feedId, authenticatedUserId);
      if (!feed) {
        logger.warn(
          `[FEED CONTROLLER] Feed ${feedId} not found or not authorized for user ${authenticatedUserId}.`
        );
        return res
          .status(404)
          .json({ error: "Feed not found or not authorized" });
      }
      res.status(200).json(feed);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in getFeedDetails for feed ${feedId}, user ${authenticatedUserId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  updateUserFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    const authenticatedUserId = req.backendUser?.id;
    const updatePayload = req.body as RssFeedUpdateDTO; // This DTO shouldn't contain userId

    if (!authenticatedUserId) {
      logger.warn(`[FEED CONTROLLER] updateUserFeed - User not authenticated.`);
      return res
        .status(401)
        .json({ error: "User not authenticated via backend token" });
    }

    try {
      const updatedFeed = await feedService.updateFeed(
        feedId,
        authenticatedUserId,
        updatePayload
      );
      if (!updatedFeed) {
        logger.warn(
          `[FEED CONTROLLER] Feed ${feedId} not found or user ${authenticatedUserId} not authorized to update.`
        );
        return res
          .status(404)
          .json({ error: "Feed not found or user not authorized to update" });
      }
      logger.info(
        `[FEED CONTROLLER] Feed ${feedId} updated successfully for user ${authenticatedUserId}.`
      );
      res.status(200).json(updatedFeed);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in updateUserFeed for feed ${feedId}, user ${authenticatedUserId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  deleteUserFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    const authenticatedUserId = req.backendUser?.id;

    if (!authenticatedUserId) {
      logger.warn(`[FEED CONTROLLER] deleteUserFeed - User not authenticated.`);
      return res
        .status(401)
        .json({ error: "User not authenticated via backend token" });
    }

    try {
      const success = await feedService.deleteFeed(feedId, authenticatedUserId);
      if (!success) {
        logger.warn(
          `[FEED CONTROLLER] Feed ${feedId} not found or user ${authenticatedUserId} not authorized to delete.`
        );
        return res
          .status(404)
          .json({ error: "Feed not found or user not authorized to delete" });
      }
      logger.info(
        `[FEED CONTROLLER] Feed ${feedId} deleted successfully for user ${authenticatedUserId}.`
      );
      res.status(204).send();
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in deleteUserFeed for feed ${feedId}, user ${authenticatedUserId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,
};
