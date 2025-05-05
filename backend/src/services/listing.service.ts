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
import { prisma } from "../utils/prisma";
import { ListingCreateDTO, ListingUpdateDTO } from "../types";
import logger from "../utils/logger";

export const listingService = {
  /**
   * Find all listings with optional filtering
   */
  async findAll(filters: any = {}) {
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

      // Build the where clause for filtering
      const where: any = {};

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
          created_at: "desc",
        },
      });
      logger.info(`Found ${listings.length} listings matching filters`);
      return listings;
    } catch (error) {
      logger.error("Error finding listings:", error);
      throw error;
    }
  },

  /**
   * Find a listing by ID
   */
  async findById(id: string) {
    try {
      const listing = await prisma.listing.findUnique({
        where: { id },
      });

      return listing;
    } catch (error) {
      logger.error(`Error finding listing with ID ${id}:`, error);
      throw error;
    }
  },

  /**
   * Create a new listing
   */
  async create(data: ListingCreateDTO) {
    try {
      const listing = await prisma.listing.create({
        data,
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
  async update(id: string, data: ListingUpdateDTO) {
    try {
      const listing = await prisma.listing.update({
        where: { id },
        data,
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
