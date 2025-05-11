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
import { Request, Response } from "express";
import { listingService } from "../services/listing.service";
import { NotFoundError, BadRequestError } from "../types";
import { StandardizedListing } from "../types/listing.types";
import logger from "../utils/logger";

export const listingController = {
  /**
   * Get all listings with optional filtering
   */
  async queryAllListings(req: Request, res: Response) {
    try {
      const listings = await listingService.findAll(req.query);
      res.json(listings);
    } catch (error) {
      logger.error("Error getting listings:", error);
      res.status(500).json({ error: "Failed to get listings" });
    }
  },

  /**
   * Get a single listing by ID
   */
  async queryListingById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const listing = await listingService.findById(id);

      if (!listing) {
        throw new NotFoundError(`Listing with ID ${id} not found`);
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
  },

  /**
   * Get listings by user ID
   */
  async queryListingsByUserId(req: Request, res: Response) {
    try {
      const { userId } = req.params;
      const listings = await listingService.findByUserId(userId);

      if (!listings || listings.length === 0) {
        return res.status(200).json({ listings: [] });
      }

      res.json({ listings });
    } catch (error) {
      logger.error(
        `Error getting listings for user ${req.params.userId}:`,
        error
      );
      res.status(500).json({ error: "Failed to get listings" });
    }
  },

  /**
   * Create a new listing
   */
  async createListing(req: Request, res: Response) {
    try {
      const listingData: StandardizedListing = {
        ...req.body,
        id: req.body.id || crypto.randomUUID(),
        availableFrom: new Date(req.body.availableFrom),
        availableTo: new Date(req.body.availableTo),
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
  },

  /**
   * Update an existing listing
   */
  async updateListing(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const listingData: Partial<StandardizedListing> = {
        ...req.body,
        price: req.body.price ? Number(req.body.price) : undefined,
        rooms: req.body.rooms ? Number(req.body.rooms) : undefined,
        bathrooms: req.body.bathrooms ? Number(req.body.bathrooms) : undefined,
        availableFrom: req.body.availableFrom
          ? new Date(req.body.availableFrom)
          : undefined,
        availableTo: req.body.availableTo
          ? new Date(req.body.availableTo)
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
  },

  /**
   * Delete a listing
   */
  async deleteListing(req: Request, res: Response) {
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
  },
};
