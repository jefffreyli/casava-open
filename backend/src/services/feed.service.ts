import { prisma } from "../utils/prisma";
import { RssFeedCreateDTO, RssFeedUpdateDTO } from "../types/feed.types";
import logger from "../utils/logger";
import crypto from "crypto";

export const feedService = {
  async createFeed(
    {
      name,
      craigslistUrl,
      userId: userEmailFromClient,
      sourceType = "craigslist",
    }: RssFeedCreateDTO,
    authenticatedUserId?: string
  ) {
    try {
      logger.info(
        `Attempting to create feed. User email from client: ${userEmailFromClient}`
      );
      const user = await prisma.user.findUnique({
        where: { email: userEmailFromClient },
      });

      if (!user) {
        logger.error(
          `User not found with email: ${userEmailFromClient}. Cannot create feed.`
        );
        throw new Error(`User with email ${userEmailFromClient} not found.`);
      }

      // Authorization check: Ensure the authenticated user is the one for whom the feed is being created
      if (authenticatedUserId && user.id !== authenticatedUserId) {
        logger.error(
          `Auth mismatch: Token user ${authenticatedUserId} vs target user ${user.id} for email ${userEmailFromClient}`
        );
        throw new Error(
          "Forbidden: You are not authorized to create a feed for this user."
        );
      }
      const actualUserId = user.id; // This is the CUID

      const feedId = crypto.randomBytes(8).toString("hex");
      const newFeed = await prisma.rssFeed.create({
        data: {
          name,
          craigslistUrl,
          userId: actualUserId,
          sourceType,
          feedId,
        },
      });
      logger.info(
        `Feed created successfully with ID ${newFeed.id} for user CUID ${actualUserId}`
      );
      return newFeed;
    } catch (error) {
      throw error;
    }
  },

  async getUserFeeds(
    userEmailFromClient: string,
    authenticatedUserId?: string
  ) {
    try {
      const user = await prisma.user.findUnique({
        where: { email: userEmailFromClient },
        select: { id: true },
      });

      if (!user) {
        logger.info(
          `User not found with email ${userEmailFromClient} when fetching feeds. Returning empty list.`
        );
        return [];
      }

      // Authorization check
      if (authenticatedUserId && user.id !== authenticatedUserId) {
        logger.warn(
          `Auth mismatch: Token user ${authenticatedUserId} attempting to fetch feeds for user ${user.id} (email: ${userEmailFromClient})`
        );
        throw new Error(
          "Forbidden: You are not authorized to view these feeds."
        );
      }

      const feeds = await prisma.rssFeed.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      });
      logger.info(
        `Retrieved ${feeds.length} feeds for user CUID ${user.id} (email: ${userEmailFromClient})`
      );
      return feeds;
    } catch (error) {
      // ... (error handling)
      throw error;
    }
  },

  async getFeedById(feedActualId: string, authenticatedUserId: string) {
    // authenticatedUserId is now the CUID
    try {
      const feed = await prisma.rssFeed.findFirst({
        // findFirst to check ownership before returning
        where: { id: feedActualId, userId: authenticatedUserId },
      });

      if (feed) {
        logger.info(
          `Retrieved feed ${feedActualId} for user ${authenticatedUserId}`
        );
      } else {
        logger.warn(
          `Feed ${feedActualId} not found or not owned by user ${authenticatedUserId}`
        );
        return null; // Return null if not found or not owned
      }
      return feed;
    } catch (error) {
      logger.error(
        `Error retrieving feed ${feedActualId} for user ${authenticatedUserId}:`,
        error
      );
      throw error;
    }
  },

  async updateFeed(
    feedActualId: string,
    authenticatedUserId: string,
    data: RssFeedUpdateDTO
  ) {
    // authenticatedUserId is CUID
    try {
      // First, verify the feed exists and belongs to the user
      const existingFeed = await prisma.rssFeed.findFirst({
        where: { id: feedActualId, userId: authenticatedUserId },
      });

      if (!existingFeed) {
        logger.warn(
          `Feed ${feedActualId} not found or user ${authenticatedUserId} is not authorized to update.`
        );
        return null;
      }

      const updatedFeed = await prisma.rssFeed.update({
        where: { id: feedActualId }, // id is unique, ownership already checked
        data: {
          name: data.name,
          craigslistUrl: data.craigslistUrl,
          sourceType: data.sourceType,
          updatedAt: new Date(), // Explicitly set updatedAt
        },
      });
      logger.info(
        `Feed ${feedActualId} updated for user ${authenticatedUserId}`
      );
      return updatedFeed;
    } catch (error) {
      logger.error(
        `Error updating feed ${feedActualId} for user ${authenticatedUserId}:`,
        error
      );
      throw error;
    }
  },

  async deleteFeed(feedActualId: string, authenticatedUserId: string) {
    // authenticatedUserId is CUID
    try {
      const existingFeed = await prisma.rssFeed.findFirst({
        where: { id: feedActualId, userId: authenticatedUserId },
      });

      if (!existingFeed) {
        logger.warn(
          `Feed ${feedActualId} not found or user ${authenticatedUserId} is not authorized to delete.`
        );
        return false;
      }

      await prisma.rssFeed.delete({
        where: { id: feedActualId }, // id is unique, ownership already checked
      });
      logger.info(
        `Feed ${feedActualId} deleted for user ${authenticatedUserId}`
      );
      return true;
    } catch (error) {
      logger.error(
        `Error deleting feed ${feedActualId} for user ${authenticatedUserId}:`,
        error
      );
      throw error;
    }
  },
};
