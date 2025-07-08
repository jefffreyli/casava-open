import { Listing, PinnedListing, User } from "@prisma/client";
import logger from "../utils/logger.js";
import { prisma } from "../lib/prisma.js";
import crypto from "crypto";
import { PINNED_LISTINGS_CONSTANTS } from "../constants/pinnedListings.constants.js";

const { MAX_PINNED_LISTINGS, MIN_RANK, MAX_RANK } = PINNED_LISTINGS_CONSTANTS;

export class PinnedListingsService {
  /**
   * Pin a listing for a user. If user already has 3 pinned listings, throws an error.
   * If replacing top 3, clears existing and adds new ones.
   */
  async pinListing(
    userId: string,
    listingId: string,
    rank?: number,
    isReplacingAll = false
  ): Promise<{
    success: boolean;
    pinnedListing?: PinnedListing;
    error?: string;
  }> {
    try {
      const startTime = Date.now();
      logger.info(
        `[PinnedListings] Starting pinListing for user: ${userId}, listing: ${listingId}`
      );

      // Check if listing exists
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
      });

      if (!listing) {
        return { success: false, error: "Listing not found" };
      }

      // If replacing all, clear existing pinned listings first
      if (isReplacingAll) {
        await prisma.pinnedListing.deleteMany({
          where: { userId },
        });
        logger.info(
          `[PinnedListings] Cleared existing pinned listings for user: ${userId}`
        );
      }

      // Check if user already has this listing pinned
      const existingPin = await prisma.pinnedListing.findUnique({
        where: {
          userId_listingId: {
            userId,
            listingId,
          },
        },
      });

      if (existingPin) {
        return { success: false, error: "Listing is already pinned" };
      }

      // Count current pinned listings
      const pinnedCount = await prisma.pinnedListing.count({
        where: { userId },
      });

      if (pinnedCount >= MAX_PINNED_LISTINGS && !isReplacingAll) {
        return {
          success: false,
          error: "You can only pin up to 3 listings. Please remove one first.",
        };
      }

      // Determine rank - if not provided, use next available rank
      let finalRank = rank;
      if (!finalRank) {
        const existingRanks = await prisma.pinnedListing.findMany({
          where: { userId },
          select: { rank: true },
          orderBy: { rank: "asc" },
        });

        const usedRanks = new Set(existingRanks.map((p) => p.rank));
        for (let i = 1; i <= MAX_PINNED_LISTINGS; i++) {
          if (!usedRanks.has(i)) {
            finalRank = i;
            break;
          }
        }
      }

      if (!finalRank || finalRank < 1 || finalRank > MAX_PINNED_LISTINGS) {
        return {
          success: false,
          error: "Invalid rank. Rank must be between 1 and 3.",
        };
      }

      // Check if rank is already taken
      const existingAtRank = await prisma.pinnedListing.findUnique({
        where: {
          userId_rank: {
            userId,
            rank: finalRank,
          },
        },
      });

      if (existingAtRank) {
        return {
          success: false,
          error: `Rank ${finalRank} is already taken. Please remove the existing listing first.`,
        };
      }

      // Create the pinned listing
      const pinnedListing = await prisma.pinnedListing.create({
        data: {
          id: crypto.randomUUID(),
          userId,
          listingId,
          rank: finalRank,
          updatedAt: new Date(),
        },
        include: {
          listing: true,
        },
      });

      logger.info(
        `[PinnedListings] Successfully pinned listing ${listingId} for user ${userId} at rank ${finalRank} in ${
          Date.now() - startTime
        }ms`
      );

      return { success: true, pinnedListing };
    } catch (error) {
      logger.error(
        `[PinnedListings] Error in pinListing for user ${userId}, listing ${listingId}:`,
        error
      );
      return { success: false, error: "Internal server error" };
    }
  }

  /**
   * Unpin a listing for a user
   */
  async unpinListing(userId: string, listingId: string): Promise<boolean> {
    try {
      const startTime = Date.now();
      logger.info(
        `[PinnedListings] Starting unpinListing for user: ${userId}, listing: ${listingId}`
      );

      const deletedPin = await prisma.pinnedListing.delete({
        where: {
          userId_listingId: {
            userId,
            listingId,
          },
        },
      });

      logger.info(
        `[PinnedListings] Successfully unpinned listing ${listingId} for user ${userId} in ${
          Date.now() - startTime
        }ms`
      );

      return true;
    } catch (error: any) {
      if (error.code === "P2025") {
        logger.warn(
          `[PinnedListings] Attempted to unpin non-existent pin for user ${userId}, listing ${listingId}`
        );
        return false;
      }
      logger.error(
        `[PinnedListings] Error in unpinListing for user ${userId}, listing ${listingId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Get all pinned listings for a user, ordered by rank
   */
  async getPinnedListings(
    userId: string
  ): Promise<(PinnedListing & { listing: Listing })[]> {
    try {
      const startTime = Date.now();
      const pinnedListings = await prisma.pinnedListing.findMany({
        where: { userId },
        include: {
          listing: true,
        },
        orderBy: {
          rank: "asc",
        },
      });

      logger.info(
        `[PinnedListings] getPinnedListings for user ${userId} completed in ${
          Date.now() - startTime
        }ms. Found ${pinnedListings.length} pinned listings`
      );
      return pinnedListings;
    } catch (error) {
      logger.error(
        `[PinnedListings] Error in getPinnedListings for user ${userId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Check if a listing is pinned by a user
   */
  async isListingPinned(
    userId: string,
    listingId: string
  ): Promise<{ isPinned: boolean; rank?: number }> {
    try {
      const pinnedListing = await prisma.pinnedListing.findUnique({
        where: {
          userId_listingId: {
            userId,
            listingId,
          },
        },
      });

      return {
        isPinned: !!pinnedListing,
        rank: pinnedListing?.rank,
      };
    } catch (error) {
      logger.error(
        `[PinnedListings] Error in isListingPinned for user ${userId}, listing ${listingId}:`,
        error
      );
      return { isPinned: false };
    }
  }

  /**
   * Batch check if multiple listings are pinned by a user
   */
  async batchIsListingPinned(
    userId: string,
    listingIds: string[]
  ): Promise<Record<string, { isPinned: boolean; rank?: number }>> {
    const startTime = Date.now();
    logger.info(
      `[PinnedListings] Starting batchIsListingPinned for user ${userId} with ${listingIds.length} listings.`
    );

    const results: Record<string, { isPinned: boolean; rank?: number }> = {};
    listingIds.forEach((id) => (results[id] = { isPinned: false }));

    if (listingIds.length === 0) {
      return results;
    }

    try {
      const pinnedListings = await prisma.pinnedListing.findMany({
        where: {
          userId,
          listingId: { in: listingIds },
        },
        select: {
          listingId: true,
          rank: true,
        },
      });

      for (const pin of pinnedListings) {
        results[pin.listingId] = {
          isPinned: true,
          rank: pin.rank,
        };
      }

      logger.info(
        `[PinnedListings] Batch pin status check for user ${userId} completed in ${
          Date.now() - startTime
        }ms. Found ${pinnedListings.length} pinned listings.`
      );
      return results;
    } catch (error) {
      logger.error(
        `[PinnedListings] Error in batchIsListingPinned for user ${userId}:`,
        error
      );
      listingIds.forEach((id) => (results[id] = { isPinned: false }));
      return results;
    }
  }

  /**
   * Reorder pinned listings by updating their ranks
   */
  async reorderPinnedListings(
    userId: string,
    listingRanks: { listingId: string; rank: number }[]
  ): Promise<boolean> {
    try {
      const startTime = Date.now();
      logger.info(
        `[PinnedListings] Starting reorderPinnedListings for user: ${userId}`
      );

      // Validate ranks are within allowed range and unique
      const ranks = listingRanks.map((lr) => lr.rank);
      const uniqueRanks = new Set(ranks);

      if (uniqueRanks.size !== ranks.length) {
        throw new Error("Duplicate ranks provided");
      }

      if (ranks.some((rank) => rank < 1 || rank > MAX_PINNED_LISTINGS)) {
        throw new Error("Invalid rank. Ranks must be between 1 and 3.");
      }

      // Update in a single transaction to avoid N+1 queries
      await prisma.$transaction(async (tx) => {
        // Use Promise.all to execute all updates concurrently within the transaction
        await Promise.all(
          listingRanks.map((lr) =>
            tx.pinnedListing.update({
              where: {
                userId_listingId: {
                  userId,
                  listingId: lr.listingId,
                },
              },
              data: {
                rank: lr.rank,
              },
            })
          )
        );
      });

      logger.info(
        `[PinnedListings] Successfully reordered ${
          listingRanks.length
        } pinned listings for user ${userId} in ${Date.now() - startTime}ms`
      );

      return true;
    } catch (error) {
      logger.error(
        `[PinnedListings] Error in reorderPinnedListings for user ${userId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Replace all pinned listings with new ones (for assistant top 3)
   */
  async replaceAllPinnedListings(
    userId: string,
    listingIds: string[]
  ): Promise<{
    success: boolean;
    pinnedListings?: (PinnedListing & { listing: Listing })[];
    error?: string;
  }> {
    try {
      const startTime = Date.now();
      logger.info(
        `[PinnedListings] Starting replaceAllPinnedListings for user: ${userId} with ${listingIds.length} listings`
      );

      if (listingIds.length > MAX_PINNED_LISTINGS) {
        return {
          success: false,
          error: `Cannot pin more than ${MAX_PINNED_LISTINGS} listings`,
        };
      }

      // Verify all listings exist
      const listings = await prisma.listing.findMany({
        where: { id: { in: listingIds } },
      });

      if (listings.length !== listingIds.length) {
        return { success: false, error: "One or more listings not found" };
      }

      // Clear existing and add new ones in a transaction
      const result = await prisma.$transaction(async (tx) => {
        // Delete existing pinned listings
        await tx.pinnedListing.deleteMany({
          where: { userId },
        });

        // Create new pinned listings using bulk create
        await tx.pinnedListing.createMany({
          data: listingIds.map((listingId, index) => ({
            id: crypto.randomUUID(),
            userId,
            listingId,
            rank: index + 1, // Rank 1, 2, 3
            updatedAt: new Date(),
          })),
        });

        // Fetch the newly created pinned listings with their associated listings
        const newPinnedListings = await tx.pinnedListing.findMany({
          where: { userId },
          include: {
            listing: true,
          },
          orderBy: {
            rank: "asc",
          },
        });

        return newPinnedListings;
      });

      logger.info(
        `[PinnedListings] Successfully replaced all pinned listings for user ${userId} in ${
          Date.now() - startTime
        }ms`
      );

      return { success: true, pinnedListings: result };
    } catch (error) {
      logger.error(
        `[PinnedListings] Error in replaceAllPinnedListings for user ${userId}:`,
        error
      );
      return { success: false, error: "Internal server error" };
    }
  }
}
