import { Request, Response } from "express";
import { SavedListingsService } from "../services/savedListings.service.js";

const savedListingsService = new SavedListingsService();

export class SavedListingsController {
  async toggleSave(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingId } = req.params;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const isSaved = await savedListingsService.toggleSave(userId, listingId);
      res.json({ isSaved });
    } catch (error) {
      console.error("Error in toggleSave controller:", error);
      if (error instanceof Error && error.message === "Listing not found") {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  }

  async getSavedListings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const listings = await savedListingsService.getSavedListings(userId);
      res.json(listings);
    } catch (error) {
      console.error("Error in getSavedListings controller:", error);
      if (error instanceof Error && error.message === "User not found") {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  }

  async checkSaveStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { listingId } = req.params;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const isSaved = await savedListingsService.isListingSaved(
        userId,
        listingId
      );
      res.json({ isSaved });
    } catch (error) {
      console.error("Error in checkSaveStatus controller:", error);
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

  async batchCheckSaveStatus(req: Request, res: Response) {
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

      // Service temporarily disabled - return empty results
      const results = listingIds.reduce((acc: Record<string, boolean>, id: string) => {
        acc[id] = false;
        return acc;
      }, {});
      res.json(results);
    } catch (error) {
      console.error("Error in batchCheckSaveStatus controller:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
}
