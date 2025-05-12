// backend/src/controllers/feed.controller.ts
import { Request, Response, NextFunction, RequestHandler } from "express";
import { feedService } from "../services/feed.service";
import logger from "../utils/logger";
import { RssFeedCreateDTO, RssFeedUpdateDTO } from "../types/feed.types";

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

    // Expect only name, craigslistUrl, and optionally sourceType from the body.
    // userId will come from the token.
    const { name, craigslistUrl, sourceType } = req.body as Omit<
      RssFeedCreateDTO,
      "userId"
    >; // RssFeedCreateDTO might need adjustment

    if (!name || !craigslistUrl) {
      logger.warn(
        "[FEED CONTROLLER] createNewFeed - Missing required fields: name or craigslistUrl",
        { body: req.body }
      );
      // Send a proper error response
      return res
        .status(400)
        .json({ error: "Missing required fields: name, craigslistUrl" });
    }

    try {
      // Prepare data for the service, using the CUID from the token.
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
      next(error); // Pass to error handling middleware
    }
  }) as RequestHandler,

  getAllUserFeeds: (async (req: Request, res: Response, next: NextFunction) => {
    const authenticatedUserId = req.backendUser?.id; // This is the CUID from the JWT

    if (!authenticatedUserId) {
      logger.warn(
        `[FEED CONTROLLER] getAllUserFeeds - User not authenticated. Token might be missing or invalid.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated via backend token" });
    }

    // The userId query parameter is no longer needed or checked here.
    // We rely solely on the authenticatedUserId from the token.

    try {
      const feeds = await feedService.getUserFeeds(authenticatedUserId); // Pass CUID to service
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
    const { feedId } = req.params; // This is RssFeed.id (CUID of the feed record)
    const authenticatedUserId = req.backendUser?.id; // User's CUID from token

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
    const { feedId } = req.params; // RssFeed.id
    const authenticatedUserId = req.backendUser?.id; // User's CUID
    const updatePayload = req.body as RssFeedUpdateDTO;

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
    const { feedId } = req.params; // RssFeed.id
    const authenticatedUserId = req.backendUser?.id; // User's CUID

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
