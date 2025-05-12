import { Request, Response, NextFunction, RequestHandler } from "express";
import { feedService } from "../services/feed.service";
import logger from "../utils/logger";
import { RssFeedCreateDTO, RssFeedUpdateDTO } from "../types/feed.types";

export const feedController = {
  createNewFeed: (async (req: Request, res: Response, next: NextFunction) => {
    // const userId = req.user?.id; // Get CUID from authenticated user
    // if (!userId) {
    //   return next({ status: 401, message: "User not authenticated" });
    // }
    // The RssFeedCreateDTO expects 'userId' to be the email for now as per useFeeds hook.
    // This is a bit inconsistent. Ideally, the backend should always work with CUIDs after auth.
    // For now, we'll keep the DTO structure and the service will resolve email to CUID.
    // However, the auth middleware *should* verify that the user performing the action
    // is the one whose email is in `req.body.userId`. This is a temporary measure.
    // A better approach: frontend sends JWT, backend extracts CUID, service uses CUID.
    // The `userId` in `RssFeedCreateDTO` should ideally be the CUID directly.

    const authUserId = req.user?.id; // CUID from token
    const {
      name,
      craigslistUrl,
      userId: emailFromBody,
      sourceType,
    } = req.body as RssFeedCreateDTO;

    // Authorization check: The authenticated user (authUserId) must match the user
    // for whom the feed is being created (derived from emailFromBody).
    // This check should be robust. For now, we assume feedService handles email-to-CUID mapping
    // and then checks if the CUID matches authUserId implicitly or explicitly.
    // This part needs careful review to ensure correct authorization.

    if (!name || !craigslistUrl || !emailFromBody) {
      // emailFromBody is expected by current RssFeedCreateDTO
      return next({
        status: 400,
        message: "Missing required fields: name, craigslistUrl, userId (email)",
      });
    }

    try {
      const feedData: RssFeedCreateDTO = {
        name,
        craigslistUrl,
        userId: emailFromBody, // Keep as email for now, service resolves it
        sourceType,
      };
      // Pass authUserId for authorization checks if feedService is adapted
      const newFeed = await feedService.createFeed(feedData, authUserId);
      res.status(201).json(newFeed);
    } catch (error) {
      logger.error("Error in createNewFeed controller:", error);
      next(error);
    }
  }) as RequestHandler,

  getAllUserFeeds: (async (req: Request, res: Response, next: NextFunction) => {
    const authenticatedUserId = req.user?.id; // CUID from token
    const authenticatedUserEmail = req.user?.email; // Email from token (if available)

    if (!authenticatedUserId || !authenticatedUserEmail) {
      return next({
        status: 401,
        message: "User not authenticated or email missing in token",
      });
    }

    // The current feedService.getUserFeeds expects an email.
    // We should use the authenticated user's email.
    try {
      // The service will then look up the User by this email to get their CUID.
      const feeds = await feedService.getUserFeeds(
        authenticatedUserEmail,
        authenticatedUserId
      );
      res.status(200).json(feeds);
    } catch (error) {
      logger.error("Error in getAllUserFeeds controller:", error);
      next(error);
    }
  }) as RequestHandler,

  getFeedDetails: (async (req: Request, res: Response, next: NextFunction) => {
    const { feedId } = req.params;
    const authenticatedUserId = req.user?.id; // CUID from token

    if (!authenticatedUserId) {
      return next({ status: 401, message: "User not authenticated" });
    }
    try {
      // Pass authenticatedUserId for authorization check
      const feed = await feedService.getFeedById(feedId, authenticatedUserId);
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
    const authenticatedUserId = req.user?.id; // CUID from token
    const updatePayload = req.body as RssFeedUpdateDTO;

    if (!authenticatedUserId) {
      return next({ status: 401, message: "User not authenticated" });
    }

    try {
      const updatedFeed = await feedService.updateFeed(
        feedId,
        authenticatedUserId, // Use CUID for authorization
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
    const authenticatedUserId = req.user?.id; // CUID from token

    if (!authenticatedUserId) {
      return next({ status: 401, message: "User not authenticated" });
    }

    try {
      const success = await feedService.deleteFeed(feedId, authenticatedUserId); // Use CUID for authorization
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
