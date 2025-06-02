import { Request, Response } from "express";
import { LikedListingsService } from "../services/likedListings.service.js";

const likedListingsService = new LikedListingsService();

export class LikedListingsController {
  async toggleLike(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingId } = req.params;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const isLiked = await likedListingsService.toggleLike(userId, listingId);
      res.json({ isLiked });
    } catch (error) {
      console.error("Error in toggleLike controller:", error);
      if (error instanceof Error && error.message === "Listing not found") {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  }

  async getLikedListings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const listings = await likedListingsService.getLikedListings(userId);
      res.json(listings);
    } catch (error) {
      console.error("Error in getLikedListings controller:", error);
      if (error instanceof Error && error.message === "User not found") {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  }

  async checkLikeStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingId } = req.params;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const isLiked = await likedListingsService.isListingLiked(
        userId,
        listingId
      );
      res.json({ isLiked });
    } catch (error) {
      console.error("Error in checkLikeStatus controller:", error);
      if (error instanceof Error) {
        if (error.message === "User not found") {
          return res.status(404).json({ message: "User not found" });
        }
        if (error.message === "Listing not found") {
          return res.status(404).json({ message: "Listing not found" });
        }
      }
      res.status(500).json({ message: "Internal server error" });
    }
  }
}
