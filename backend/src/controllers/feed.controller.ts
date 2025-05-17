// backend/src/controllers/feed.controller.ts
import { Request, Response, NextFunction, RequestHandler } from "express";
import { feedService } from "../services/feed.service.js";
import logger from "../utils/logger.js";
import { RssFeedCreateDTO, RssFeedUpdateDTO } from "../types/feed.types.js";

// Define a type for the payload coming from the client for creating a feed
// This interface defines the expected shape of the request body for creating a feed.
interface FeedCreationClientPayload {
  name: string;
  craigslistUrl: string;
  sourceType?: string;
}

export const feedController = {
  /**
   * Handles the creation of a new feed.
   * Expects feed data in the request body and the authenticated user's CUID from `req.user`.
   * @param req - Express request object, `req.user` is populated by `authenticateTokenMiddleware`.
   * @param res - Express response object.
   * @param next - Express next middleware function.
   */
  createNewFeed: (async (req: Request, res: Response, next: NextFunction) => {
    // Use req.user.id, which is populated by authenticateTokenMiddleware (RSA256 JWTs)
    const authenticatedUserCuid = req.user?.id;

    if (!authenticatedUserCuid) {
      logger.warn(
        `[FEED CONTROLLER] createNewFeed - User not authenticated. req.user.id is missing. This indicates an issue with the authenticateTokenMiddleware or token.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated or user ID missing in token" });
    }

    // Extract feed data from the request body.
    const { name, craigslistUrl, sourceType } =
      req.body as FeedCreationClientPayload;

    // Validate required fields.
    if (!name || !craigslistUrl) {
      logger.warn(
        "[FEED CONTROLLER] createNewFeed - Missing required fields: name or craigslistUrl",
        { body: req.body, userId: authenticatedUserCuid }
      );
      return res
        .status(400)
        .json({ error: "Missing required fields: name, craigslistUrl" });
    }

    try {
      // Prepare payload for the service layer.
      const feedPayloadForService: RssFeedCreateDTO = {
        // Use RssFeedCreateDTO if it matches, or the interface
        name,
        craigslistUrl,
        sourceType,
        // userId is not part of client payload, it's from the authenticated token
      };

      // Call the service to create the feed.
      const newFeed = await feedService.createFeed(
        feedPayloadForService,
        authenticatedUserCuid // Pass the CUID from the token
      );
      logger.info(
        `[FEED CONTROLLER] Feed created successfully with ID ${newFeed.id} for user ${authenticatedUserCuid}`
      );
      // Respond with the newly created feed.
      res.status(201).json(newFeed);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in createNewFeed controller for user ${authenticatedUserCuid}:`,
        error
      );
      // Pass error to the centralized error handler.
      next(error);
    }
  }) as RequestHandler,

  /**
   * Retrieves all feeds for the authenticated user.
   * User ID is obtained from `req.user.id`.
   * @param req - Express request object.
   * @param res - Express response object.
   * @param next - Express next middleware function.
   */
  getAllUserFeeds: (async (req: Request, res: Response, next: NextFunction) => {
    // Use req.user.id for RSA256 JWT user sessions
    const authenticatedUserId = req.user?.id;

    if (!authenticatedUserId) {
      logger.warn(
        `[FEED CONTROLLER] getAllUserFeeds - User not authenticated. req.user.id is missing.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated or user ID missing in token" });
    }

    try {
      // Call service to get all feeds for the user.
      const feeds = await feedService.getUserFeeds(authenticatedUserId);
      logger.info(
        `[FEED CONTROLLER] Fetched ${feeds.length} feeds for user ${authenticatedUserId}`
      );
      // Respond with the user's feeds.
      return res.status(200).json(feeds);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in getAllUserFeeds controller for user ${authenticatedUserId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  /**
   * Retrieves details for a specific feed, ensuring the authenticated user owns it.
   * @param req - Express request object, containing `feedId` in params and `req.user.id`.
   * @param res - Express response object.
   * @param next - Express next middleware function.
   */
  getFeedDetails: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    // Use req.user.id for RSA256 JWT user sessions
    const authenticatedUserId = req.user?.id;

    if (!authenticatedUserId) {
      logger.warn(
        `[FEED CONTROLLER] getFeedDetails - User not authenticated for feed ${feedId}.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated or user ID missing in token" });
    }

    try {
      // Call service to get feed details, ensuring user authorization.
      const feed = await feedService.getFeedById(feedId, authenticatedUserId);
      if (!feed) {
        logger.warn(
          `[FEED CONTROLLER] Feed ${feedId} not found or not authorized for user ${authenticatedUserId}.`
        );
        return res
          .status(404)
          .json({ error: "Feed not found or not authorized" });
      }
      // Respond with feed details.
      res.status(200).json(feed);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in getFeedDetails for feed ${feedId}, user ${authenticatedUserId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  /**
   * Updates a specific feed for the authenticated user.
   * @param req - Express request object, with `feedId` in params, update data in body, and `req.user.id`.
   * @param res - Express response object.
   * @param next - Express next middleware function.
   */
  updateUserFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    // Use req.user.id for RSA256 JWT user sessions
    const authenticatedUserId = req.user?.id;
    const updatePayload = req.body as RssFeedUpdateDTO;

    if (!authenticatedUserId) {
      logger.warn(
        `[FEED CONTROLLER] updateUserFeed - User not authenticated for feed ${feedId}.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated or user ID missing in token" });
    }

    try {
      // Call service to update the feed.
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
      // Respond with the updated feed.
      res.status(200).json(updatedFeed);
    } catch (error) {
      logger.error(
        `[FEED CONTROLLER] Error in updateUserFeed for feed ${feedId}, user ${authenticatedUserId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  /**
   * Deletes a specific feed for the authenticated user.
   * @param req - Express request object, with `feedId` in params and `req.user.id`.
   * @param res - Express response object.
   * @param next - Express next middleware function.
   */
  deleteUserFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    // Use req.user.id for RSA256 JWT user sessions
    const authenticatedUserId = req.user?.id;

    if (!authenticatedUserId) {
      logger.warn(
        `[FEED CONTROLLER] deleteUserFeed - User not authenticated for feed ${feedId}.`
      );
      return res
        .status(401)
        .json({ error: "User not authenticated or user ID missing in token" });
    }

    try {
      // Call service to delete the feed.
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
      // Respond with 204 No Content on successful deletion.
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
