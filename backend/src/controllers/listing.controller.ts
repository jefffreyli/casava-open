/**
 * Listing controller.
 * Handles HTTP requests for listing resources.
 */
import { Request, Response, NextFunction, RequestHandler } from "express";
import { listingService } from "../services/listing.service.js";
import { NotFoundError, ForbiddenError } from "../types/error.types.js"; // Assuming ForbiddenError is defined
import { StandardizedListing } from "../types/listing.types.js";
import logger from "../utils/logger.js";
import crypto from "crypto";

export const listingController = {
  /**
   * Get all listings, scoped to the authenticated user's feeds, with optional client-side filtering.
   */
  queryAllListings: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        logger.warn(
          "[ListingController] queryAllListings: Unauthorized attempt. No userId in req.user."
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }
      logger.info(
        `[ListingController] queryAllListings: User ${userId} fetching listings with filters: ${JSON.stringify(
          req.query
        )}`
      );

      const listings = await listingService.findAll(req.query, userId);

      // ETag and Caching logic (optional but good for performance)
      const listingsString = JSON.stringify(listings);
      const etag = crypto
        .createHash("md5")
        .update(listingsString)
        .digest("hex");
      if (req.headers["if-none-match"] === etag) {
        return res.status(304).end(); // Not Modified
      }
      res.set({
        ETag: etag,
        "Cache-Control": "private, max-age=60, stale-while-revalidate=30", // Example: Cache for 1 min, allow stale for 30s
      });

      res.json(listings);
    } catch (error) {
      logger.error(
        "[ListingController] queryAllListings: Error fetching listings:",
        error
      );
      next(error); // Pass to global error handler
    }
  }) as RequestHandler,

  /**
   * Get a single listing by ID, ensuring it belongs to the authenticated user's feeds.
   */
  queryListingById: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const userId = req.user?.id;
      const { id: listingId } = req.params;

      if (!userId) {
        logger.warn(
          `[ListingController] queryListingById: Unauthorized attempt for listing ${listingId}. No userId.`
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }
      logger.info(
        `[ListingController] queryListingById: User ${userId} fetching listing ${listingId}.`
      );

      const listing = await listingService.findById(listingId, userId);

      if (!listing) {
        return next(
          new NotFoundError(
            `Listing with ID ${listingId} not found or not accessible by user.`
          )
        );
      }
      res.json(listing);
    } catch (error) {
      logger.error(
        `[ListingController] queryListingById: Error fetching listing ${req.params.id}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  /**
   * Get listings for a specific user ID (typically for "my listings" views).
   * Ensures the authenticated user is requesting their own listings.
   */
  queryListingsByUserId: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const authenticatedUserId = req.user?.id;
      const requestedUserIdFromParams = req.params.userId;

      if (!authenticatedUserId) {
        logger.warn(
          `[ListingController] queryListingsByUserId: Unauthorized. No authenticatedUserId.`
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }

      if (requestedUserIdFromParams !== authenticatedUserId) {
        logger.warn(
          `[ListingController] queryListingsByUserId: User ${authenticatedUserId} attempted to access listings for user ${requestedUserIdFromParams}. Forbidden.`
        );
        return next(
          new ForbiddenError(
            "Forbidden: Cannot access another user's listings."
          )
        );
      }
      logger.info(
        `[ListingController] queryListingsByUserId: User ${authenticatedUserId} fetching their own listings.`
      );

      const listings = await listingService.findByUserId(authenticatedUserId);

      // Caching logic for user-specific data
      const listingsString = JSON.stringify(listings);
      const etag = crypto
        .createHash("md5")
        .update(listingsString)
        .digest("hex");
      if (req.headers["if-none-match"] === etag) {
        return res.status(304).end();
      }
      res.set({
        ETag: etag,
        "Cache-Control": "private, max-age=300, stale-while-revalidate=60",
      });

      res.json({ listings }); // Often good to wrap array in an object
    } catch (error) {
      logger.error(
        `[ListingController] queryListingsByUserId: Error fetching listings for user ${req.params.userId}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  /**
   * Create a new listing. The listing will be associated with the authenticated user
   * via the feedId they provide (which must belong to them).
   */
  createListing: (async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        logger.warn(
          "[ListingController] createListing: Unauthorized attempt. No userId."
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }
      logger.info(
        `[ListingController] createListing: User ${userId} creating listing with data: ${JSON.stringify(
          req.body
        )}`
      );

      // Basic validation, more can be added (e.g., with Zod)
      if (!req.body.feedId || !req.body.title || !req.body.postUrl) {
        return res
          .status(400)
          .json({ error: "Missing required fields (feedId, title, postUrl)." });
      }

      const listingData: StandardizedListing = {
        ...req.body,
        userId: userId, // Ensure listing.userId is set to the authenticated user
        // Convert date strings to Date objects if necessary, and numbers
        availableFrom: new Date(req.body.availableFrom),
        availableTo: new Date(req.body.availableTo),
        price: parseFloat(req.body.price),
        rooms: parseInt(req.body.rooms, 10),
        bathrooms: parseFloat(req.body.bathrooms),
      };

      const newListing = await listingService.create(listingData, userId);
      res.status(201).json(newListing);
    } catch (error) {
      logger.error("[ListingController] createListing: Error:", error);
      next(error);
    }
  }) as RequestHandler,

  /**
   * Update an existing listing. Ensures the user owns the feed the listing belongs to.
   */
  updateListing: (async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const { id: listingId } = req.params;

      if (!userId) {
        logger.warn(
          `[ListingController] updateListing: Unauthorized for listing ${listingId}. No userId.`
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }
      logger.info(
        `[ListingController] updateListing: User ${userId} updating listing ${listingId} with data: ${JSON.stringify(
          req.body
        )}`
      );

      const listingData: Partial<StandardizedListing> = {
        ...req.body,
        // Convert numbers and dates if present in body
        ...(req.body.price && { price: parseFloat(req.body.price) }),
        ...(req.body.rooms && { rooms: parseInt(req.body.rooms, 10) }),
        ...(req.body.bathrooms && {
          bathrooms: parseFloat(req.body.bathrooms),
        }),
        ...(req.body.availableFrom && {
          availableFrom: new Date(req.body.availableFrom),
        }),
        ...(req.body.availableTo && {
          availableTo: new Date(req.body.availableTo),
        }),
      };

      const updatedListing = await listingService.update(
        listingId,
        listingData,
        userId
      );
      if (!updatedListing) {
        return next(
          new NotFoundError(
            `Listing with ID ${listingId} not found or not accessible by user for update.`
          )
        );
      }
      res.json(updatedListing);
    } catch (error) {
      logger.error(
        `[ListingController] updateListing: Error updating listing ${req.params.id}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  /**
   * Delete a listing. Ensures the user owns the feed the listing belongs to.
   */
  deleteListing: (async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const { id: listingId } = req.params;

      if (!userId) {
        logger.warn(
          `[ListingController] deleteListing: Unauthorized for listing ${listingId}. No userId.`
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }
      logger.info(
        `[ListingController] deleteListing: User ${userId} deleting listing ${listingId}.`
      );

      const success = await listingService.delete(listingId, userId);
      if (!success) {
        return next(
          new NotFoundError(
            `Listing with ID ${listingId} not found or not accessible by user for deletion.`
          )
        );
      }
      res.status(204).send(); // No content
    } catch (error) {
      logger.error(
        `[ListingController] deleteListing: Error deleting listing ${req.params.id}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,
};
