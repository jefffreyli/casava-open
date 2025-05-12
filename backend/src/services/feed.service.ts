import { prisma } from "../utils/prisma";
import { RssFeedCreateDTO, RssFeedUpdateDTO } from "../types/feed.types";
import logger from "../utils/logger";
import crypto from "crypto";

export const feedService = {
  async createFeed({
    name,
    craigslistUrl,
    userId: userEmailFromClient,
    sourceType = "craigslist",
  }: RssFeedCreateDTO) {
    // RssFeedCreateDTO's userId field is carrying the email
    try {
      logger.info(
        `Attempting to create feed. User email from client: ${userEmailFromClient}`
      );

      // Step 1: Find the user by their email to get their actual CUID id
      const user = await prisma.user.findUnique({
        where: { email: userEmailFromClient },
      });

      if (!user) {
        logger.error(
          `User not found with email: ${userEmailFromClient}. Cannot create feed.`
        );
        // It's better to throw an error that the controller can catch and send a proper HTTP response
        throw new Error(
          `User with email ${userEmailFromClient} not found. Ensure the user is registered.`
        );
      }

      const actualUserId = user.id; // This is the CUID from the User table
      logger.info(
        `Found user CUID: ${actualUserId} for email: ${userEmailFromClient}`
      );

      const feedId = crypto.randomBytes(8).toString("hex");

      const newFeed = await prisma.rssFeed.create({
        data: {
          name,
          craigslistUrl,
          userId: actualUserId, // *** Crucially, use the CUID (actualUserId) here ***
          sourceType,
          feedId,
        },
      });
      logger.info(
        `Feed created successfully with ID ${newFeed.id} for user CUID ${actualUserId}`
      );
      return newFeed;
    } catch (error) {
      // Log the error with more context if it's not the "User not found" error.
      if (
        !(error instanceof Error && error.message.includes("User with email"))
      ) {
        logger.error(
          `Error in feedService.createFeed for email ${userEmailFromClient}:`,
          error
        );
      }
      throw error; // Re-throw to be caught by controller's error handling
    }
  },

  async getUserFeeds(userEmailFromClient: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { email: userEmailFromClient },
        select: { id: true }, // Only need the ID for querying feeds
      });

      if (!user) {
        logger.info(
          `User not found with email ${userEmailFromClient} when fetching feeds. Returning empty list.`
        );
        return []; // No user, so no feeds
      }

      const feeds = await prisma.rssFeed.findMany({
        where: { userId: user.id }, // Query RssFeed table by the actual CUID (user.id)
        orderBy: { createdAt: "desc" },
      });
      logger.info(
        `Retrieved ${feeds.length} feeds for user CUID ${user.id} (email: ${userEmailFromClient})`
      );
      return feeds;
    } catch (error) {
      logger.error(
        `Error retrieving feeds for user email ${userEmailFromClient}:`,
        error
      );
      throw error;
    }
  },

  async getFeedById(feedActualId: string, userEmailFromClient: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { email: userEmailFromClient },
        select: { id: true },
      });
      if (!user) {
        logger.warn(
          `User ${userEmailFromClient} not found. Get feed by ID operation for feed ${feedActualId} denied.`
        );
        return null;
      }

      const feed = await prisma.rssFeed.findUnique({
        where: { id: feedActualId, userId: user.id }, // Check ownership using CUID
      });

      if (feed) {
        logger.info(
          `Retrieved feed ${feedActualId} for user ${user.id} (${userEmailFromClient})`
        );
      } else {
        logger.warn(
          `Feed ${feedActualId} not found or not owned by user ${user.id} (${userEmailFromClient})`
        );
      }
      return feed;
    } catch (error) {
      logger.error(
        `Error retrieving feed ${feedActualId} for user email ${userEmailFromClient}:`,
        error
      );
      throw error;
    }
  },

  async updateFeed(
    feedActualId: string,
    userEmailFromClient: string,
    data: RssFeedUpdateDTO
  ) {
    try {
      const user = await prisma.user.findUnique({
        where: { email: userEmailFromClient },
        select: { id: true },
      });
      if (!user) {
        logger.warn(
          `User ${userEmailFromClient} not found. Update operation for feed ${feedActualId} denied.`
        );
        return null;
      }

      // First, verify the feed exists and belongs to the user (using CUID)
      const existingFeed = await prisma.rssFeed.findFirst({
        where: { id: feedActualId, userId: user.id },
      });

      if (!existingFeed) {
        logger.warn(
          `Feed ${feedActualId} not found or user CUID ${user.id} (${userEmailFromClient}) is not authorized to update.`
        );
        return null;
      }

      const updatedFeed = await prisma.rssFeed.update({
        where: { id: feedActualId },
        data: {
          name: data.name,
          craigslistUrl: data.craigslistUrl,
          sourceType: data.sourceType,
        },
      });
      logger.info(
        `Feed ${feedActualId} updated for user CUID ${user.id} (${userEmailFromClient})`
      );
      return updatedFeed;
    } catch (error) {
      logger.error(
        `Error updating feed ${feedActualId} for user email ${userEmailFromClient}:`,
        error
      );
      throw error;
    }
  },

  async deleteFeed(feedActualId: string, userEmailFromClient: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { email: userEmailFromClient },
        select: { id: true },
      });
      if (!user) {
        logger.warn(
          `User ${userEmailFromClient} not found. Delete operation for feed ${feedActualId} denied.`
        );
        return false;
      }

      const existingFeed = await prisma.rssFeed.findFirst({
        where: { id: feedActualId, userId: user.id },
      });

      if (!existingFeed) {
        logger.warn(
          `Feed ${feedActualId} not found or user CUID ${user.id} (${userEmailFromClient}) is not authorized to delete.`
        );
        return false;
      }

      await prisma.rssFeed.delete({
        where: { id: feedActualId },
      });
      logger.info(
        `Feed ${feedActualId} deleted for user CUID ${user.id} (${userEmailFromClient})`
      );
      return true;
    } catch (error) {
      logger.error(
        `Error deleting feed ${feedActualId} for user email ${userEmailFromClient}:`,
        error
      );
      throw error;
    }
  },
};
