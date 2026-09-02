/**
 * Listing controller.
 * Handles HTTP requests for listing resources.
 */
import { Request, Response, NextFunction, RequestHandler } from "express";
import { listingService } from "../services/listing.service.js";
import { NotFoundError, ForbiddenError } from "../types/error.types.js";
import { StandardizedListing } from "../types/listing.types.js";
import logger from "../utils/logger.js";
import crypto from "crypto";
import { processListingService } from "../services/processing/processing.service.js";
import { trustAssessmentService } from "../services/trust-assessment.service.js";

interface TrustAssessmentHandlerDependencies {
  findListing: (listingId: string, userId: string) => Promise<unknown | null>;
  getAssessment: (listing: unknown) => Promise<unknown>;
}

export function createTrustAssessmentHandler(
  dependencies: TrustAssessmentHandlerDependencies = {
    findListing: (listingId, userId) => listingService.findById(listingId, userId),
    getAssessment: (listing) => trustAssessmentService.getForListing(listing),
  }
): RequestHandler {
  return (async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      const { id: listingId } = req.params;
      if (!userId) {
        return next(new ForbiddenError("Unauthorized: User not authenticated."));
      }

      const listing = await dependencies.findListing(listingId, userId);
      if (!listing) {
        return next(
          new NotFoundError(
            `Listing with ID ${listingId} not found or not accessible by user.`
          )
        );
      }

      const assessment = await dependencies.getAssessment(listing);
      res.set("Cache-Control", "private, max-age=60");
      res.json(assessment);
    } catch (error) {
      logger.error("[ListingController] Trust assessment request failed", {
        listingId: req.params.id,
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      next(error);
    }
  }) as RequestHandler;
}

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

      // Pass all query params, service will pick what it needs (including page, pageSize)
      const queryFilters = req.query;
      logger.info(
        `[ListingController] queryAllListings: User ${userId} fetching listings with filters: ${JSON.stringify(
          queryFilters
        )}`
      );

      const { listings, totalCount } = await listingService.findAll(
        queryFilters,
        userId
      );

      // ETag and Caching logic
      const responseDataString = JSON.stringify({ listings, totalCount });
      const etag = crypto
        .createHash("md5")
        .update(responseDataString)
        .digest("hex");

      if (req.headers["if-none-match"] === etag) {
        return res.status(304).end();
      }
      res.set({
        ETag: etag,
        "Cache-Control": "private, max-age=60, stale-while-revalidate=30",
      });

      res.json({
        listings,
        totalCount,
        currentPage: parseInt((queryFilters.page as string) || "1", 10),
        pageSize: parseInt((queryFilters.pageSize as string) || "12", 10),
      });
    } catch (error) {
      logger.error(
        "[ListingController] queryAllListings: Error fetching listings:",
        error
      );
      next(error);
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
   * Return a versioned trust assessment after applying the same listing-level
   * authorization as the listing endpoint.
   */
  queryTrustAssessment: createTrustAssessmentHandler(),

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

      res.json({ listings });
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

      if (!req.body.feedId || !req.body.title || !req.body.postUrl) {
        return res
          .status(400)
          .json({ error: "Missing required fields (feedId, title, postUrl)." });
      }

      const listingData: StandardizedListing = {
        ...req.body,
        userId: userId,
        availableFrom: new Date(req.body.availableFrom),
        availableTo: new Date(req.body.availableTo),
        price: req.body.price,
        rooms: parseInt(req.body.rooms, 10),
        bathrooms: parseFloat(req.body.bathrooms),
        // ensure other fields like source, intent, address are correctly mapped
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
        ...(req.body.price && { price: req.body.price }),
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
      res.status(204).send();
    } catch (error) {
      logger.error(
        `[ListingController] deleteListing: Error deleting listing ${req.params.id}:`,
        error
      );
      next(error);
    }
  }) as RequestHandler,

  /**
   * Parse a listing from a natural language description.
   */
  parseListingFromDescription: async (
    req: Request,
    res: Response
  ): Promise<void> => {
    try {
      const { description } = req.body;

      if (!description) {
        res.status(400).json({ error: "Description is required" });
        return;
      }

      // Generate a unique ID for this natural language input
      const sourceId = crypto.randomUUID();

      // Process the natural language description
      const processed = await processListingService({
        description,
        sourceId,
        casavaId: sourceId,
        postUrl: "natural-language-input",
        postTime: new Date().toISOString(),
        source: "MANUAL",
        intent: "SUBLEASE",
        feedIdForProcessing: "natural-language",
        userIdForProcessing: req.user?.id,
      });

      // Return the processed listing
      res.json({
        success: true,
        listing: Array.isArray(processed) ? processed[0] : processed,
      });
    } catch (error) {
      logger.error(
        "[ListingController] parseListingFromDescription: Error processing description:",
        error
      );
      res.status(500).json({
        success: false,
        error: "Failed to parse listing details",
        details: error instanceof Error ? error.message : String(error),
      });
    }
  },
};
