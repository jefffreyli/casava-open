import { Request, Response } from "express";
import { PinnedListingsService } from "../services/pinnedListings.service.js";
import logger from "../utils/logger.js";

const pinnedListingsService = new PinnedListingsService();

export class PinnedListingsController {
  /**
   * Pin a listing for the authenticated user
   */
  async pinListing(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingId } = req.params;
      const { rank } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      logger.info(
        `[PinnedListingsController] Pin request from user ${userId} for listing ${listingId}`
      );

      const result = await pinnedListingsService.pinListing(
        userId,
        listingId,
        rank
      );

      if (!result.success) {
        if (result.error?.includes("already has 3 pinned listings")) {
          return res.status(400).json({
            message: result.error,
            code: "MAX_PINS_REACHED",
          });
        }
        return res.status(400).json({ message: result.error });
      }

      res.json({
        success: true,
        pinnedListing: result.pinnedListing,
        message: "Listing pinned successfully",
      });
    } catch (error) {
      logger.error("Error in pinListing controller:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Unpin a listing for the authenticated user
   */
  async unpinListing(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingId } = req.params;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      logger.info(
        `[PinnedListingsController] Unpin request from user ${userId} for listing ${listingId}`
      );

      const success = await pinnedListingsService.unpinListing(
        userId,
        listingId
      );

      if (!success) {
        return res
          .status(404)
          .json({ message: "Listing not found in pinned listings" });
      }

      res.json({
        success: true,
        message: "Listing unpinned successfully",
      });
    } catch (error) {
      logger.error("Error in unpinListing controller:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Get all pinned listings for the authenticated user
   */
  async getPinnedListings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const pinnedListings = await pinnedListingsService.getPinnedListings(
        userId
      );

      // Transform the response to match the expected frontend format
      const listings = pinnedListings.map((pin) => ({
        ...pin.listing,
        pinRank: pin.rank,
        pinnedAt: pin.createdAt,
      }));

      res.json({
        success: true,
        listings,
        count: listings.length,
      });
    } catch (error) {
      logger.error("Error in getPinnedListings controller:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Check if a listing is pinned by the authenticated user
   */
  async checkPinStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingId } = req.params;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const result = await pinnedListingsService.isListingPinned(
        userId,
        listingId
      );
      res.json(result);
    } catch (error) {
      logger.error("Error in checkPinStatus controller:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Batch check pin status for multiple listings
   */
  async batchCheckPinStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingIds } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      if (
        !listingIds ||
        !Array.isArray(listingIds) ||
        listingIds.length === 0
      ) {
        return res
          .status(400)
          .json({ message: "listingIds array is required" });
      }

      // Limit batch size to prevent abuse
      if (listingIds.length > 100) {
        return res
          .status(400)
          .json({ message: "Batch size cannot exceed 100" });
      }

      const results = await pinnedListingsService.batchIsListingPinned(
        userId,
        listingIds
      );
      res.json(results);
    } catch (error) {
      logger.error("Error in batchCheckPinStatus controller:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Reorder pinned listings
   */
  async reorderPinnedListings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingRanks } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      if (!listingRanks || !Array.isArray(listingRanks)) {
        return res
          .status(400)
          .json({ message: "listingRanks array is required" });
      }

      // Validate the format
      const isValidFormat = listingRanks.every(
        (lr) =>
          lr && typeof lr.listingId === "string" && typeof lr.rank === "number"
      );

      if (!isValidFormat) {
        return res.status(400).json({
          message: "Each item must have listingId (string) and rank (number)",
        });
      }

      await pinnedListingsService.reorderPinnedListings(userId, listingRanks);

      res.json({
        success: true,
        message: "Pinned listings reordered successfully",
      });
    } catch (error) {
      logger.error("Error in reorderPinnedListings controller:", error);
      if (error instanceof Error) {
        if (
          error.message.includes("Duplicate ranks") ||
          error.message.includes("Invalid rank")
        ) {
          return res.status(400).json({ message: error.message });
        }
      }
      res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Replace all pinned listings with new ones (for assistant top 3)
   */
  async replaceAllPinnedListings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingIds } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      if (!listingIds || !Array.isArray(listingIds)) {
        return res
          .status(400)
          .json({ message: "listingIds array is required" });
      }

      logger.info(
        `[PinnedListingsController] Replace all pins request from user ${userId} with ${listingIds.length} listings`
      );

      const result = await pinnedListingsService.replaceAllPinnedListings(
        userId,
        listingIds
      );

      if (!result.success) {
        return res.status(400).json({ message: result.error });
      }

      // Transform response to match frontend format
      const listings =
        result.pinnedListings?.map((pin) => ({
          ...pin.listing,
          pinRank: pin.rank,
          pinnedAt: pin.createdAt,
        })) || [];

      res.json({
        success: true,
        listings,
        count: listings.length,
        message: "All pinned listings replaced successfully",
      });
    } catch (error) {
      logger.error("Error in replaceAllPinnedListings controller:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
}
