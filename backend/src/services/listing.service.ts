/**
 * Listing service.
 * Contains business logic for listing operations.
 * Interacts with Prisma client for database operations.
 *
 * Functions:
 * - getListings: Retrieve listings with filtering
 * - getListingById: Get single listing by ID
 * - createListing: Create new listing
 * - updateListing: Update existing listing
 * - deleteListing: Remove listing
 */
import { prisma } from "../utils/prisma.js";
import { StandardizedListing } from "../types/listing.types.js";
import logger from "../utils/logger.js";
import { ListingSource } from "../types/listing.types.js";

export const listingService = {
  /**
   * Find all listings with optional filtering
   */
  async findAll(filters: any = {}, userId: string) {
    try {
      // Extract filter parameters
      const {
        price_min,
        price_max,
        property_type,
        bedrooms,
        bathrooms,
        location,
        available_from,
        available_until,
        source,
        intent,
        ...otherFilters
      } = filters;

      // First, find all feed IDs associated with the given userId
      const userFeeds = await prisma.feed.findMany({
        where: { userId },
        select: { id: true },
      });

      const feedIds = userFeeds.map((feed) => feed.id);

      // Build the where clause for filtering
      const where: any = {
        feedId: {
          in: feedIds, // Filter listings where feedId is in the list of user's feed IDs
        },
      };

      // Apply filters if they exist
      if (price_min) {
        where.price = { gte: price_min };
      }

      if (price_max) {
        if (where.price) {
          where.price.lte = price_max;
        } else {
          where.price = { lte: price_max };
        }
      }

      if (property_type) {
        where.property_type = property_type;
      }

      if (bedrooms) {
        where.bedrooms = parseInt(bedrooms as string, 10);
      }

      if (bathrooms) {
        where.bathrooms = parseFloat(bathrooms as string);
      }

      if (location) {
        where.location = { contains: location, mode: "insensitive" };
      }

      if (available_from) {
        where.available_from = { gte: available_from };
      }

      if (available_until) {
        where.available_until = { lte: available_until };
      }

      if (source) {
        where.source = source;
      }

      if (intent) {
        where.intent = intent;
      }

      // Add any additional filters
      Object.entries(otherFilters).forEach(([key, value]) => {
        where[key] = value;
      });

      // Query the database
      const listings = await prisma.listing.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
        include: {
          user: true,
          feed: true, // Include feed information
        },
      });
      logger.info(
        `Found ${listings.length} listings matching filters for user ${userId}`
      );
      return listings;
    } catch (error) {
      logger.error("Error finding listings:", error);
      throw error;
    }
  },

  /**
   * Find a listing by ID, ensuring it belongs to the user's feeds
   */
  async findById(id: string, userId: string) {
    try {
      // First, find all feed IDs associated with the given userId
      const userFeeds = await prisma.feed.findMany({
        where: { userId },
        select: { id: true },
      });

      const feedIds = userFeeds.map((feed) => feed.id);

      const listing = await prisma.listing.findFirst({
        where: {
          id,
          feedId: {
            in: feedIds, // Only return if listing belongs to one of user's feeds
          },
        },
        include: {
          user: true,
          feed: true,
        },
      });

      if (!listing) {
        logger.warn(
          `Listing ${id} not found or not authorized for user ${userId}`
        );
        return null;
      }

      return listing;
    } catch (error) {
      logger.error(`Error finding listing with ID ${id}:`, error);
      throw error;
    }
  },

  /**
   * Find listings by user ID, ensuring they belong to the user's feeds
   */
  async findByUserId(userId: string) {
    try {
      // First, find all feed IDs associated with the given userId
      const userFeeds = await prisma.feed.findMany({
        where: { userId },
        select: { id: true },
      });

      const feedIds = userFeeds.map((feed) => feed.id);

      const listings = await prisma.listing.findMany({
        where: {
          feedId: {
            in: feedIds, // Only return listings that belong to user's feeds
          },
        },
        include: {
          user: true,
          feed: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      logger.info(`Found ${listings.length} listings for user ${userId}`);
      return listings;
    } catch (error) {
      logger.error(`Error finding listings for user ${userId}:`, error);
      throw error;
    }
  },

  /**
   * Create a new listing
   */
  async create(data: StandardizedListing) {
    try {
      const listing = await prisma.listing.create({
        data: {
          title: data.title,
          description: data.description,
          price: data.price ? Number(data.price) : 0,
          addressStreet: data.address?.street,
          addressCity: data.address?.city,
          addressState: data.address?.state,
          addressPostalCode: data.address?.postalCode,
          addressCountry: data.address?.country,
          rooms: data.rooms,
          bathrooms: data.bathrooms,
          amenities: data.amenities,
          contactMethod: data.contactMethod,
          images: data.images,
          parking: data.parking,
          genderPreference: data.genderPreference,
          availableFrom: data.availableFrom,
          availableTo: data.availableTo,
          updatedAt: new Date(),
          userId: data.userId,
          casavaId: data.casavaId,
          sourceId: data.sourceId,
          postTime: data.postTime,
          postUrl: data.postUrl,
          source: ListingSource.CRAIGSLIST,
          intent: data.intent,
          feedId: data.feedId,
        },
        include: {
          user: true,
        },
      });

      return listing;
    } catch (error) {
      logger.error("Error creating listing:", error);
      throw error;
    }
  },

  /**
   * Update an existing listing
   */
  async update(id: string, data: Partial<StandardizedListing>) {
    try {
      const listing = await prisma.listing.update({
        where: { id },
        data: {
          title: data.title,
          description: data.description,
          price: data.price ? Number(data.price) : undefined,
          addressStreet: data.address?.street,
          addressCity: data.address?.city,
          addressState: data.address?.state,
          addressPostalCode: data.address?.postalCode,
          addressCountry: data.address?.country,
          rooms: data.rooms,
          bathrooms: data.bathrooms,
          amenities: data.amenities,
          contactMethod: data.contactMethod,
          images: data.images,
          parking: data.parking,
          genderPreference: data.genderPreference,
          availableFrom: data.availableFrom,
          availableTo: data.availableTo,
          updatedAt: new Date(),
          userId: data.userId,
        },
        include: {
          user: true,
        },
      });

      return listing;
    } catch (error) {
      logger.error(`Error updating listing with ID ${id}:`, error);
      throw error;
    }
  },

  /**
   * Delete a listing
   */
  async delete(id: string) {
    try {
      const listing = await prisma.listing.delete({
        where: { id },
      });

      return listing;
    } catch (error) {
      logger.error(`Error deleting listing with ID ${id}:`, error);
      throw error;
    }
  },
};
