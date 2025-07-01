import { Request, Response } from "express";
import { PinnedListingsService } from "../services/pinnedListings.service.js";
import logger from "../utils/logger.js";
import { BaseController, ValidationError } from "./base.controller.js";
import { PINNED_LISTINGS_CONSTANTS } from "../constants/pinnedListings.constants.js";

const pinnedListingsService = new PinnedListingsService();

export class PinnedListingsController extends BaseController {
  /**
   * Pin a listing for the authenticated user
   */
  pinListing = this.asyncHandler(async (req: Request, res: Response) => {
    const userId = this.getUserId(req);
    const { listingId } = req.params;
    const { rank } = req.body;

    if (!listingId) {
      throw new ValidationError("listingId is required");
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
        res.status(400).json({
          message: result.error,
          code: "MAX_PINS_REACHED",
        });
        return;
      }
      throw new ValidationError(result.error || "Failed to pin listing");
    }

    this.sendSuccess(
      res,
      { pinnedListing: result.pinnedListing },
      "Listing pinned successfully"
    );
  }, "pinListing");

  /**
   * Unpin a listing for the authenticated user
   */
  unpinListing = this.asyncHandler(async (req: Request, res: Response) => {
    const userId = this.getUserId(req);
    const { listingId } = req.params;

    if (!listingId) {
      throw new ValidationError("listingId is required");
    }

    logger.info(
      `[PinnedListingsController] Unpin request from user ${userId} for listing ${listingId}`
    );

    const success = await pinnedListingsService.unpinListing(userId, listingId);

    if (!success) {
      res
        .status(404)
        .json({ message: "Listing not found in pinned listings" });
      return;
    }

    this.sendSuccess(res, {}, "Listing unpinned successfully");
  }, "unpinListing");

  /**
   * Get all pinned listings for the authenticated user
   */
  getPinnedListings = this.asyncHandler(async (req: Request, res: Response) => {
    const userId = this.getUserId(req);

    const pinnedListings = await pinnedListingsService.getPinnedListings(
      userId
    );

    // Transform the response to match the expected frontend format
    const listings = pinnedListings.map((pin) => ({
      ...pin.listing,
      pinRank: pin.rank,
      pinnedAt: pin.createdAt,
    }));

    this.sendSuccess(res, {
      listings,
      count: listings.length,
    });
  }, "getPinnedListings");

  /**
   * Check if a listing is pinned by the authenticated user
   */
  checkPinStatus = this.asyncHandler(async (req: Request, res: Response) => {
    const userId = this.getUserId(req);
    const { listingId } = req.params;

    if (!listingId) {
      throw new ValidationError("listingId is required");
    }

    const result = await pinnedListingsService.isListingPinned(
      userId,
      listingId
    );
    
    res.json(result);
  }, "checkPinStatus");

  /**
   * Batch check pin status for multiple listings
   */
  batchCheckPinStatus = this.asyncHandler(async (req: Request, res: Response) => {
    const userId = this.getUserId(req);
    const listingIds = this.validateArrayField(req.body, "listingIds", PINNED_LISTINGS_CONSTANTS.MAX_BATCH_SIZE);

    const results = await pinnedListingsService.batchIsListingPinned(
      userId,
      listingIds
    );
    
    res.json(results);
  }, "batchCheckPinStatus");

  /**
   * Reorder pinned listings
   */
  reorderPinnedListings = this.asyncHandler(async (req: Request, res: Response) => {
    const userId = this.getUserId(req);
    const listingRanks = this.validateArrayField(req.body, "listingRanks");

    // Validate the format
    const isValidFormat = listingRanks.every(
      (lr) =>
        lr && typeof lr.listingId === "string" && typeof lr.rank === "number"
    );

    if (!isValidFormat) {
      throw new ValidationError(
        "Each item must have listingId (string) and rank (number)"
      );
    }

    await pinnedListingsService.reorderPinnedListings(userId, listingRanks);

    this.sendSuccess(res, {}, "Pinned listings reordered successfully");
  }, "reorderPinnedListings");

  /**
   * Replace all pinned listings with new ones (for assistant top 3)
   */
  replaceAllPinnedListings = this.asyncHandler(async (req: Request, res: Response) => {
    const userId = this.getUserId(req);
    const listingIds = this.validateArrayField(req.body, "listingIds", PINNED_LISTINGS_CONSTANTS.MAX_PINNED_LISTINGS);

    logger.info(
      `[PinnedListingsController] Replace all pins request from user ${userId} with ${listingIds.length} listings`
    );

    const result = await pinnedListingsService.replaceAllPinnedListings(
      userId,
      listingIds
    );

    if (!result.success) {
      throw new ValidationError(result.error || "Failed to replace pinned listings");
    }

    // Transform response to match frontend format
    const listings =
      result.pinnedListings?.map((pin) => ({
        ...pin.listing,
        pinRank: pin.rank,
        pinnedAt: pin.createdAt,
      })) || [];

    this.sendSuccess(
      res,
      {
        listings,
        count: listings.length,
      },
      "All pinned listings replaced successfully"
    );
  }, "replaceAllPinnedListings");
}
