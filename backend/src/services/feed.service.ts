// backend/src/services/feed.service.ts
import { prisma } from "../utils/prisma";
// RssFeedCreateDTO is for data coming from controller after user is identified
// RssFeedUpdateDTO for updating existing feeds
import { RssFeedUpdateDTO } from "../types/feed.types";
import logger from "../utils/logger";
import crypto from "crypto";

// Payload expected from the controller for creating a feed
interface FeedCreationServicePayload {
  name: string;
  craigslistUrl: string;
  sourceType?: string;
}

export const feedService = {
  async createFeed(
    feedPayload: FeedCreationServicePayload,
    actualUserCuid: string // CUID from the validated token
  ) {
    try {
      logger.info(
        `Attempting to create feed titled "${feedPayload.name}" for user CUID: ${actualUserCuid}`
      );

      const userExists = await prisma.user.findUnique({
        where: { id: actualUserCuid },
      });

      if (!userExists) {
        logger.error(
          `User with CUID ${actualUserCuid} not found in database. Cannot create feed.`
        );
        throw new Error(`User with ID ${actualUserCuid} not found.`);
      }

      const feedId = crypto.randomBytes(8).toString("hex");
      const newFeed = await prisma.rssFeed.create({
        data: {
          name: feedPayload.name,
          craigslistUrl: feedPayload.craigslistUrl,
          userId: actualUserCuid, // Use the CUID from the token
          sourceType: feedPayload.sourceType || "craigslist",
          feedId,
        },
      });
      logger.info(
        `Feed created successfully with ID ${newFeed.id} for user CUID ${actualUserCuid}`
      );
      return newFeed;
    } catch (error) {
      logger.error(
        `Error creating feed for user CUID ${actualUserCuid}:`,
        error
      );
      throw error;
    }
  },

  async getUserFeeds(
    userCuid: string // Expecting CUID from the token
  ) {
    try {
      const feeds = await prisma.rssFeed.findMany({
        where: { userId: userCuid }, // Query by the CUID
        orderBy: { createdAt: "desc" },
      });
      logger.info(`Retrieved ${feeds.length} feeds for user CUID ${userCuid}`);
      return feeds;
    } catch (error) {
      logger.error(`Error fetching feeds for user CUID ${userCuid}:`, error);
      throw error;
    }
  },

  async getFeedById(feedActualId: string, authenticatedUserCuid: string) {
    try {
      const feed = await prisma.rssFeed.findFirst({
        where: { id: feedActualId, userId: authenticatedUserCuid },
      });

      if (feed) {
        logger.info(
          `Retrieved feed ${feedActualId} for user ${authenticatedUserCuid}`
        );
      } else {
        logger.warn(
          `Feed ${feedActualId} not found or not owned by user ${authenticatedUserCuid}`
        );
        return null;
      }
      return feed;
    } catch (error) {
      logger.error(
        `Error retrieving feed ${feedActualId} for user ${authenticatedUserCuid}:`,
        error
      );
      throw error;
    }
  },

  async updateFeed(
    feedActualId: string,
    authenticatedUserCuid: string,
    data: RssFeedUpdateDTO
  ) {
    try {
      const existingFeed = await prisma.rssFeed.findFirst({
        where: { id: feedActualId, userId: authenticatedUserCuid },
      });

      if (!existingFeed) {
        logger.warn(
          `Feed ${feedActualId} not found or user ${authenticatedUserCuid} is not authorized to update.`
        );
        return null;
      }

      const updatedFeed = await prisma.rssFeed.update({
        where: { id: feedActualId },
        data: {
          name: data.name,
          craigslistUrl: data.craigslistUrl,
          sourceType: data.sourceType,
          updatedAt: new Date(),
        },
      });
      logger.info(
        `Feed ${feedActualId} updated for user ${authenticatedUserCuid}`
      );
      return updatedFeed;
    } catch (error) {
      logger.error(
        `Error updating feed ${feedActualId} for user ${authenticatedUserCuid}:`,
        error
      );
      throw error;
    }
  },

  async deleteFeed(feedActualId: string, authenticatedUserCuid: string) {
    try {
      const existingFeed = await prisma.rssFeed.findFirst({
        where: { id: feedActualId, userId: authenticatedUserCuid },
      });

      if (!existingFeed) {
        logger.warn(
          `Feed ${feedActualId} not found or user ${authenticatedUserCuid} is not authorized to delete.`
        );
        return false;
      }

      await prisma.rssFeed.delete({
        where: { id: feedActualId },
      });
      logger.info(
        `Feed ${feedActualId} deleted for user ${authenticatedUserCuid}`
      );
      return true;
    } catch (error) {
      logger.error(
        `Error deleting feed ${feedActualId} for user ${authenticatedUserCuid}:`,
        error
      );
      throw error;
    }
  },
};
