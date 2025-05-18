/**
 * Listing controller.
 * Handles HTTP requests for listing resources.
 * Converts between HTTP and service layer.
 *
 * Responsibilities:
 * - Request validation
 * - Parameter extraction
 * - Response formatting
 * - Error handling
 * - Service layer delegation
 */
import { Request, Response, RequestHandler } from "express";
import { listingService } from "../services/listing.service.js";
import { NotFoundError } from "../types/error.types.js";
import { StandardizedListing } from "../types/listing.types.js";
import logger from "../utils/logger.js";
import crypto from "crypto";

export const listingController = {
  /**
   * Get all listings with optional filtering
   */
  queryAllListings: (async (req: Request, res: Response) => {
    try {
      // Get userId from authenticated user
      const userId = req.user?.id;
      if (!userId) {
        logger.warn(
          "Unauthorized attempt to get listings: No userId found in req.user"
        );
        return res
          .status(401)
          .json({ error: "Unauthorized: User not authenticated" });
      }

      const listings = await listingService.findAll(req.query, userId);

      // Generate ETag from listings data
      const listingsString = JSON.stringify(listings);
      const etag = crypto
        .createHash("md5")
        .update(listingsString)
        .digest("hex");

      // Check if client's cached version matches
      if (req.headers["if-none-match"] === etag) {
        return res.status(304).end(); // Not Modified
      }

      // Set cache headers
      res.set({
        ETag: etag,
        "Cache-Control": "public, max-age=300, stale-while-revalidate=60", // Cache for 5 minutes, stale for 1 minute
        Vary: "Accept-Encoding", // Vary cache by encoding
      });

      res.json(listings);
    } catch (error) {
      logger.error("Error getting listings:", error);
      res.status(500).json({ error: "Failed to get listings" });
    }
  }) as RequestHandler,

  /**
   * Get a single listing by ID
   */
  queryListingById: (async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        logger.warn(
          "Unauthorized attempt to get listing: No userId found in req.user"
        );
        return res
          .status(401)
          .json({ error: "Unauthorized: User not authenticated" });
      }

      const { id } = req.params;
      const listing = await listingService.findById(id, userId);

      if (!listing) {
        throw new NotFoundError(
          `Listing with ID ${id} not found or not authorized`
        );
      }

      res.json(listing);
    } catch (error) {
      if (error instanceof NotFoundError) {
        res.status(404).json({ error: error.message });
      } else {
        logger.error(`Error getting listing with ID ${req.params.id}:`, error);
        res.status(500).json({ error: "Failed to get listing" });
      }
    }
  }) as RequestHandler,

  /**
   * Get listings by user ID with browser caching
   */
  queryListingsByUserId: (async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        logger.warn(
          "Unauthorized attempt to get listings: No userId found in req.user"
        );
        return res
          .status(401)
          .json({ error: "Unauthorized: User not authenticated" });
      }

      // Ensure users can only access their own listings
      const requestedUserId = req.params.userId;
      if (requestedUserId !== userId) {
        logger.warn(
          `User ${userId} attempted to access listings for user ${requestedUserId}`
        );
        return res
          .status(403)
          .json({ error: "Forbidden: Cannot access other users' listings" });
      }

      const listings = await listingService.findByUserId(userId);

      if (!listings || listings.length === 0) {
        return res.status(200).json({ listings: [] });
      }

      // Generate ETag from listings data
      const listingsString = JSON.stringify(listings);
      const etag = crypto
        .createHash("md5")
        .update(listingsString)
        .digest("hex");

      // Check if client's cached version matches
      if (req.headers["if-none-match"] === etag) {
        return res.status(304).end(); // Not Modified
      }

      // Set cache headers
      res.set({
        ETag: etag,
        "Cache-Control": "private, max-age=3600, stale-while-revalidate=60", // Cache for 1 hour, stale for 1 minute
        Vary: "Accept-Encoding", // Vary cache by encoding
      });

      res.json({ listings });
    } catch (error) {
      logger.error(
        `Error getting listings for user ${req.params.userId}:`,
        error
      );
      res.status(500).json({ error: "Failed to get listings" });
    }
  }) as RequestHandler,

  /**
   * Create a new listing
   */
  createListing: (async (req: Request, res: Response) => {
    try {
      const listingData: StandardizedListing = {
        ...req.body,
        id: req.body.id || crypto.randomUUID(),
        available_from: new Date(req.body.available_from),
        available_to: new Date(req.body.available_to),
        price: Number(req.body.price),
        rooms: Number(req.body.rooms),
        bathrooms: Number(req.body.bathrooms),
      };

      const newListing = await listingService.create(listingData);
      res.status(201).json(newListing);
    } catch (error) {
      logger.error("Error creating listing:", error);
      res.status(500).json({ error: "Failed to create listing" });
    }
  }) as RequestHandler,

  /**
   * Update an existing listing
   */
  updateListing: (async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const listingData: Partial<StandardizedListing> = {
        ...req.body,
        price: req.body.price ? Number(req.body.price) : undefined,
        rooms: req.body.rooms ? Number(req.body.rooms) : undefined,
        bathrooms: req.body.bathrooms ? Number(req.body.bathrooms) : undefined,
        available_from: req.body.available_from
          ? new Date(req.body.available_from)
          : undefined,
        available_to: req.body.available_to
          ? new Date(req.body.available_to)
          : undefined,
      };

      const updatedListing = await listingService.update(id, listingData);
      res.json(updatedListing);
    } catch (error) {
      if (error instanceof NotFoundError) {
        res.status(404).json({ error: error.message });
      } else {
        logger.error(`Error updating listing with ID ${req.params.id}:`, error);
        res.status(500).json({ error: "Failed to update listing" });
      }
    }
  }) as RequestHandler,

  /**
   * Delete a listing
   */
  deleteListing: (async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await listingService.delete(id);
      res.status(204).send();
    } catch (error) {
      if (error instanceof NotFoundError) {
        res.status(404).json({ error: error.message });
      } else {
        logger.error(`Error deleting listing with ID ${req.params.id}:`, error);
        res.status(500).json({ error: "Failed to delete listing" });
      }
    }
  }) as RequestHandler,
};
