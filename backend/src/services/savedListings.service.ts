import { Listing, User } from "@prisma/client";
import logger from "../utils/logger.js";
import { prisma } from "../lib/prisma.js";

// In-memory store for debouncing toggle operations
const operationTracker = new Map<
  string,
  { inProgress: boolean; timeoutId?: NodeJS.Timeout }
>();
const DEBOUNCE_MS = 300;

export class SavedListingsService {
  /**
   * Toggles the saved state of a listing for a user with debouncing to prevent race conditions.
   * This is the primary endpoint for all save/unsave actions.
   */
  async toggleSave(userId: string, listingId: string): Promise<boolean> {
    const operationKey = `${userId}:${listingId}`;

    if (
      operationTracker.has(operationKey) &&
      operationTracker.get(operationKey)?.inProgress
    ) {
      logger.warn(
        `[SavedListings] Debounced duplicate toggle request for key: ${operationKey}`
      );
      return this.isListingSaved(userId, listingId);
    }

    operationTracker.set(operationKey, { inProgress: true });

    try {
      const startTime = Date.now();
      logger.info(
        `[SavedListings] Starting toggleSave for key: ${operationKey}`
      );

      const userWithSavedListing = await prisma.user.findFirst({
        where: {
          id: userId,
          savedListings: { some: { id: listingId } },
        },
        select: { id: true },
      });

      const isCurrentlySaved = !!userWithSavedListing;

      const updateOperation = isCurrentlySaved
        ? { disconnect: { id: listingId } }
        : { connect: { id: listingId } };

      await prisma.user.update({
        where: { id: userId },
        data: {
          savedListings: updateOperation,
        },
      });

      logger.info(
        `[SavedListings] toggleSave for key: ${operationKey} completed in ${
          Date.now() - startTime
        }ms`
      );
      return !isCurrentlySaved;
    } catch (error) {
      logger.error(
        `[SavedListings] Error in toggleSave for key: ${operationKey}:`,
        error
      );
      throw error;
    } finally {
      operationTracker.delete(operationKey);
    }
  }

  async getSavedListings(userId: string): Promise<Listing[]> {
    try {
      const startTime = Date.now();
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          savedListings: {
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      });

      if (!user) {
        logger.warn(
          `[SavedListings] User not found for getSavedListings: ${userId}`
        );
        return [];
      }

      logger.info(
        `[SavedListings] getSavedListings for user ${userId} completed in ${
          Date.now() - startTime
        }ms`
      );
      return user.savedListings;
    } catch (error) {
      logger.error(
        `[SavedListings] Error in getSavedListings for user ${userId}:`,
        error
      );
      throw error;
    }
  }

  async isListingSaved(userId: string, listingId: string): Promise<boolean> {
    const startTime = Date.now();
    try {
      const savedListing = await prisma.user.findFirst({
        where: {
          id: userId,
          savedListings: {
            some: {
              id: listingId,
            },
          },
        },
        select: {
          id: true,
        },
      });
      logger.info(
        `[SavedListings] isListingSaved for user ${userId}, listing ${listingId} completed in ${
          Date.now() - startTime
        }ms`
      );
      return !!savedListing;
    } catch (error) {
      logger.error(
        `[SavedListings] Error in isListingSaved for user ${userId}, listing ${listingId}:`,
        error
      );
      return false;
    }
  }

  async batchIsListingSaved(
    userId: string,
    listingIds: string[]
  ): Promise<Record<string, boolean>> {
    const startTime = Date.now();
    logger.info(
      `[SavedListings] Starting batchIsListingSaved for user ${userId} with ${listingIds.length} listings.`
    );

    const results: Record<string, boolean> = {};
    listingIds.forEach((id) => (results[id] = false));

    if (listingIds.length === 0) {
      return results;
    }

    try {
      const savedLinks = await prisma.user.findFirst({
        where: { id: userId },
        select: {
          savedListings: {
            where: { id: { in: listingIds } },
            select: { id: true },
          },
        },
      });

      if (savedLinks?.savedListings) {
        for (const listing of savedLinks.savedListings) {
          results[listing.id] = true;
        }
      }

      logger.info(
        `[SavedListings] Batch status check for user ${userId} completed in ${
          Date.now() - startTime
        }ms. Found ${savedLinks?.savedListings.length || 0} saved listings.`
      );
      return results;
    } catch (error) {
      logger.error(
        `[SavedListings] Error in batchIsListingSaved for user ${userId}:`,
        error
      );
      listingIds.forEach((id) => (results[id] = false));
      return results;
    }
  }
}
