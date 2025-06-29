import { Request, Response, NextFunction, RequestHandler } from "express";
import { rankingService } from "../services/ranking.service.js";
import { listingService } from "../services/listing.service.js";
import { UserPreferences, RankedListing } from "../services/ranking.service.js";
import { ForbiddenError, ValidationError } from "../types/error.types.js";
import {
  ContactMethod,
  ListingSource,
  ListingIntent,
} from "../types/listing.types.js";
import logger from "../utils/logger.js";

export const rankingController = {
  /**
   * Rank listings based on user preferences
   * POST /api/listings/rank
   */
  rankListings: (async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        logger.warn(
          "[RankingController] rankListings: Unauthorized attempt. No userId."
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }

      const userPreferences: UserPreferences = req.body.preferences;
      const requestedFeedId = req.body.feedId; // Optional: rank only listings from specific feed
      const limit = parseInt(req.body.limit || "10", 10);

      if (!userPreferences) {
        return next(new ValidationError("User preferences are required"));
      }

      logger.info(
        `[RankingController] rankListings: User ${userId} requesting rankings with preferences: ${JSON.stringify(
          userPreferences
        )}`
      );

      // Fetch listings accessible to the user
      const filters: any = {};
      if (requestedFeedId) {
        filters.feedId = requestedFeedId;
      }

      // Apply basic filters from user preferences to reduce LLM processing load
      if (userPreferences.maxPrice) {
        filters.price_max = userPreferences.maxPrice;
      }
      if (userPreferences.minRooms) {
        filters.rooms = userPreferences.minRooms;
      }
      if (userPreferences.location) {
        filters.location = userPreferences.location;
      }

      const { listings } = await listingService.findAll(filters, userId);

      if (listings.length === 0) {
        return res.json({
          rankings: [],
          summary: {
            totalListings: 0,
            topScore: 0,
            averageScore: 0,
            marketInsights: ["No listings found matching your basic criteria"],
          },
        });
      }

      // Convert Prisma listings to StandardizedListing format
      const standardizedListings = listings.map((listing) => ({
        casavaId: listing.casavaId,
        sourceId: listing.sourceId,
        title: listing.title,
        description: listing.description,
        address: {
          street: listing.addressStreet,
          city: listing.addressCity,
          state: listing.addressState,
          postalCode: listing.addressPostalCode,
          country: listing.addressCountry,
        },
        price: String(listing.price),
        availableFrom: listing.availableFrom,
        availableTo: listing.availableTo,
        rooms: listing.rooms,
        bathrooms: listing.bathrooms,
        amenities: listing.amenities,
        contactMethod: listing.contactMethod as ContactMethod,
        images: listing.images,
        parking: listing.parking || false,
        genderPreference: listing.genderPreference || "",
        postTime: listing.postTime,
        postUrl: listing.postUrl,
        source: listing.source as ListingSource,
        intent: listing.intent as ListingIntent,
        isSubleaseListing: true, // Listings from database are assumed to be valid sublease listings
        userId: listing.userId || "",
        feedId: listing.feedId,
      }));

      // Perform AI ranking
      const rankingResult = await rankingService.rankListingsForUser(
        userPreferences,
        standardizedListings
      );

      // Return top N rankings
      const topRankings = rankingResult.rankings
        .sort((a: RankedListing, b: RankedListing) => b.score - a.score)
        .slice(0, limit);

      logger.info(
        `[RankingController] rankListings: Successfully ranked ${topRankings.length} listings for user ${userId}`
      );

      res.json({
        rankings: topRankings,
        summary: rankingResult.summary,
      });
    } catch (error) {
      logger.error("[RankingController] rankListings: Error:", error);
      next(error);
    }
  }) as RequestHandler,

  /**
   * Get quick recommendations based on simple preferences
   * POST /api/listings/recommendations
   */
  getRecommendations: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        logger.warn(
          "[RankingController] getRecommendations: Unauthorized attempt. No userId."
        );
        return next(
          new ForbiddenError("Unauthorized: User not authenticated.")
        );
      }

      const { maxPrice, minRooms, location, moveInDate } = req.body;
      const limit = parseInt(req.body.limit || "5", 10);

      const userPreferences: UserPreferences = {
        maxPrice,
        minRooms,
        location,
        moveInDate,
        priorities: ["price", "location", "size"], // Default priorities
      };

      logger.info(
        `[RankingController] getRecommendations: User ${userId} requesting quick recommendations`
      );

      // Use the existing ranking logic with simplified preferences
      const filters: any = {};
      if (maxPrice) filters.price_max = maxPrice;
      if (minRooms) filters.rooms = minRooms;
      if (location) filters.location = location;

      const { listings } = await listingService.findAll(filters, userId);

      if (listings.length === 0) {
        return res.json({
          recommendations: [],
          message: "No listings found matching your criteria",
        });
      }

      // Convert to StandardizedListing format
      const standardizedListings = listings.map((listing) => ({
        casavaId: listing.casavaId,
        sourceId: listing.sourceId,
        title: listing.title,
        description: listing.description,
        address: {
          street: listing.addressStreet,
          city: listing.addressCity,
          state: listing.addressState,
          postalCode: listing.addressPostalCode,
          country: listing.addressCountry,
        },
        price: String(listing.price),
        availableFrom: listing.availableFrom,
        availableTo: listing.availableTo,
        rooms: listing.rooms,
        bathrooms: listing.bathrooms,
        amenities: listing.amenities,
        contactMethod: listing.contactMethod as ContactMethod,
        images: listing.images,
        parking: listing.parking || false,
        genderPreference: listing.genderPreference || "",
        postTime: listing.postTime,
        postUrl: listing.postUrl,
        source: listing.source as ListingSource,
        intent: listing.intent as ListingIntent,
        isSubleaseListing: true, // Listings from database are assumed to be valid sublease listings
        userId: listing.userId || "",
        feedId: listing.feedId,
      }));

      const topListings = await rankingService.getTopListings(
        userPreferences,
        standardizedListings,
        limit
      );

      logger.info(
        `[RankingController] getRecommendations: Successfully generated ${topListings.length} recommendations for user ${userId}`
      );

      res.json({
        recommendations: topListings,
        message: `Found ${topListings.length} personalized recommendations`,
      });
    } catch (error) {
      logger.error("[RankingController] getRecommendations: Error:", error);
      next(error);
    }
  }) as RequestHandler,
};
