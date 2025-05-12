import { Request, Response, NextFunction, RequestHandler } from "express";
import { feedService } from "../services/feed.service";
import logger from "../utils/logger";
import { RssFeedCreateDTO, RssFeedUpdateDTO } from "../types/feed.types";

export const feedController = {
  createNewFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const { name, craigslistUrl, userId, sourceType } =
      req.body as RssFeedCreateDTO;

    if (!name || !craigslistUrl || !userId) {
      return next({
        status: 400,
        message: "Missing required fields: name, craigslistUrl, userId",
      });
    }

    try {
      const feedData: RssFeedCreateDTO = {
        name,
        craigslistUrl,
        userId,
        sourceType,
      };
      const newFeed = await feedService.createFeed(feedData);
      res.status(201).json(newFeed);
    } catch (error) {
      logger.error("Error in createNewFeed controller:", error);
      next(error);
    }
  }) as RequestHandler,

  getAllUserFeeds: (async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.query.userId as string;
    if (!userId) {
      return next({
        status: 400,
        message: "Missing required query parameter: userId",
      });
    }
    try {
      const feeds = await feedService.getUserFeeds(userId);
      res.status(200).json(feeds);
    } catch (error) {
      logger.error("Error in getAllUserFeeds controller:", error);
      next(error);
    }
  }) as RequestHandler,

  getFeedDetails: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    const userId = req.query.userId as string;
    if (!userId) {
      return next({
        status: 400,
        message: "Missing required query parameter: userId for authorization",
      });
    }

    try {
      const feed = await feedService.getFeedById(feedId, userId);
      if (!feed) {
        return next({
          status: 404,
          message: "Feed not found or not authorized",
        });
      }
      res.status(200).json(feed);
    } catch (error) {
      logger.error(
        `Error in getFeedDetails controller for feed ${feedId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  updateUserFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    const userIdFromBody = req.body.userId as string;
    // Remove userId from updateData as it's used for authorization, not to update the feed's userId directly
    const { userId, ...updatePayload } = req.body as RssFeedUpdateDTO & {
      userId: string;
    };

    if (!userIdFromBody) {
      return next({
        status: 400,
        message: "Missing userId in request body for authorization",
      });
    }

    try {
      const updatedFeed = await feedService.updateFeed(
        feedId,
        userIdFromBody,
        updatePayload
      );
      if (!updatedFeed) {
        return next({
          status: 404,
          message: "Feed not found or user not authorized to update",
        });
      }
      res.status(200).json(updatedFeed);
    } catch (error) {
      logger.error(
        `Error in updateUserFeed controller for feed ${feedId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  deleteUserFeed: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    const userIdFromBody = req.body.userId as string;

    if (!userIdFromBody) {
      return next({
        status: 400,
        message: "Missing userId in request body for authorization",
      });
    }

    try {
      const success = await feedService.deleteFeed(feedId, userIdFromBody);
      if (!success) {
        return next({
          status: 404,
          message: "Feed not found or user not authorized to delete",
        });
      }
      res.status(204).send();
    } catch (error) {
      logger.error(
        `Error in deleteUserFeed controller for feed ${feedId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,
};
