/**
 * Listing service.
 * Contains business logic for listing operations.
 * Interacts with Prisma client for database operations.
 */
import { prisma } from "../utils/prisma.js";
import {
  StandardizedListing,
  ListingSource,
  ContactMethod,
  ListingIntent,
} from "../types/listing.types.js";
import logger from "../utils/logger.js";
import { Prisma } from "@prisma/client";

export const listingService = {
  async findAll(
    filters: any = {},
    userId: string
  ): Promise<
    Prisma.ListingGetPayload<{
      include: { user: true; feed: { include: { user: true } } };
    }>[]
  > {
    try {
      logger.info(
        `[ListingService] findAll: Called for userId: ${userId} with client filters: ${JSON.stringify(
          filters
        )}`
      );

      const userFeeds = await prisma.feed.findMany({
        where: { userId: userId },
        select: { id: true, name: true },
      });

      logger.info(
        `[ListingService] findAll: User ${userId} owns ${
          userFeeds.length
        } feeds: ${JSON.stringify(
          userFeeds.map((f) => ({ id: f.id, name: f.name }))
        )}`
      );

      if (userFeeds.length === 0) {
        logger.info(
          `[ListingService] findAll: User ${userId} has no feeds. Returning empty list.`
        );
        return [];
      }
      const feedIdsTheUserOwns = userFeeds.map((feed) => feed.id);

      const whereClause: Prisma.ListingWhereInput = {
        feedId: {
          in: feedIdsTheUserOwns,
        },
      };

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
        feedId: clientRequestedSpecificFeedId,
      } = filters;

      // Price filter
      const priceFilterConditions: Prisma.FloatFilter = {};
      let applyPriceFilter = false;
      if (price_min !== undefined && !isNaN(parseFloat(price_min))) {
        priceFilterConditions.gte = parseFloat(price_min);
        applyPriceFilter = true;
      }
      if (price_max !== undefined && !isNaN(parseFloat(price_max))) {
        priceFilterConditions.lte = parseFloat(price_max);
        applyPriceFilter = true;
      }
      if (applyPriceFilter) {
        whereClause.price = priceFilterConditions;
      }

      // Property type (assuming search in title)
      if (property_type && typeof property_type === "string") {
        whereClause.title = { contains: property_type, mode: "insensitive" };
      }

      if (bedrooms !== undefined && !isNaN(parseInt(bedrooms as string, 10))) {
        whereClause.rooms = parseInt(bedrooms as string, 10);
      }
      if (bathrooms !== undefined && !isNaN(parseFloat(bathrooms as string))) {
        whereClause.bathrooms = parseFloat(bathrooms as string);
      }

      if (location && typeof location === "string") {
        whereClause.OR = [
          { addressCity: { contains: location, mode: "insensitive" } },
          { description: { contains: location, mode: "insensitive" } },
          { title: { contains: location, mode: "insensitive" } },
        ];
      }

      if (available_from && !isNaN(new Date(available_from).getTime())) {
        whereClause.availableFrom = { gte: new Date(available_from) };
      }
      if (available_until && !isNaN(new Date(available_until).getTime())) {
        whereClause.availableTo = { lte: new Date(available_until) };
      }

      if (
        source &&
        Object.values(ListingSource).includes(source as ListingSource)
      ) {
        whereClause.source = source as ListingSource;
      }
      if (
        intent &&
        Object.values(ListingIntent).includes(intent as ListingIntent)
      ) {
        whereClause.intent = intent as ListingIntent;
      }

      if (
        clientRequestedSpecificFeedId &&
        typeof clientRequestedSpecificFeedId === "string" &&
        clientRequestedSpecificFeedId.trim() !== ""
      ) {
        const requestedFeed = clientRequestedSpecificFeedId.trim();
        logger.info(
          `[ListingService] findAll: Client requested specific feedId: '${requestedFeed}'`
        );
        if (feedIdsTheUserOwns.includes(requestedFeed)) {
          whereClause.feedId = requestedFeed;
          logger.info(
            `[ListingService] findAll: Applied specific feedId filter: ${requestedFeed}.`
          );
        } else {
          logger.warn(
            `[ListingService] findAll: User ${userId} requested specific feedId ${requestedFeed} which they do not own or is invalid. Returning no listings.`
          );
          return [];
        }
      } else {
        logger.info(
          `[ListingService] findAll: No valid specific feedId filter from client. Using all owned feedIds: ${JSON.stringify(
            feedIdsTheUserOwns
          )}`
        );
      }

      logger.debug(
        `[ListingService] findAll: Final Prisma whereClause: ${JSON.stringify(
          whereClause
        )}`
      );
      const listings = await prisma.listing.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        include: { user: true, feed: { include: { user: true } } },
      });
      logger.info(
        `[ListingService] findAll: Returning ${listings.length} listings for user ${userId}.`
      );
      return listings;
    } catch (error) {
      logger.error(
        `[ListingService] findAll: Error for userId ${userId}:`,
        error
      );
      throw error;
    }
  },

  async findById(
    id: string,
    userId: string
  ): Promise<Prisma.ListingGetPayload<{
    include: { user: true; feed: { include: { user: true } } };
  }> | null> {
    try {
      logger.debug(
        `[ListingService] findById: Called for listingId: ${id}, userId: ${userId}`
      );
      const userFeeds = await prisma.feed.findMany({
        where: { userId: userId },
        select: { id: true },
      });

      if (userFeeds.length === 0) {
        logger.info(`[ListingService] findById: User ${userId} has no feeds.`);
        return null;
      }
      const feedIds = userFeeds.map((feed) => feed.id);

      const listing = await prisma.listing.findFirst({
        where: { id: id, feedId: { in: feedIds } },
        include: { user: true, feed: { include: { user: true } } },
      });

      if (!listing) {
        logger.warn(
          `[ListingService] findById: Listing ${id} not found or not accessible by userId: ${userId}.`
        );
      } else {
        logger.info(
          `[ListingService] findById: Successfully found listing ${id} for userId: ${userId}.`
        );
      }
      return listing;
    } catch (error) {
      logger.error(
        `[ListingService] findById: Error for listingId ${id}, userId ${userId}:`,
        error
      );
      throw error;
    }
  },

  async findByUserId(ownerUserId: string): Promise<
    Prisma.ListingGetPayload<{
      include: { user: true; feed: { include: { user: true } } };
    }>[]
  > {
    try {
      logger.debug(
        `[ListingService] findByUserId: Called for ownerUserId: ${ownerUserId}`
      );
      const userFeeds = await prisma.feed.findMany({
        where: { userId: ownerUserId },
        select: { id: true },
      });

      if (userFeeds.length === 0) {
        logger.info(
          `[ListingService] findByUserId: User ${ownerUserId} has no feeds.`
        );
        return [];
      }
      const feedIds = userFeeds.map((feed) => feed.id);

      const listings = await prisma.listing.findMany({
        where: { feedId: { in: feedIds } },
        include: { user: true, feed: { include: { user: true } } },
        orderBy: { createdAt: "desc" },
      });
      logger.info(
        `[ListingService] findByUserId: Found ${listings.length} listings for ownerUserId: ${ownerUserId}.`
      );
      return listings;
    } catch (error) {
      logger.error(
        `[ListingService] findByUserId: Error for ownerUserId ${ownerUserId}:`,
        error
      );
      throw error;
    }
  },

  async create(
    data: StandardizedListing,
    authenticatedUserId: string
  ): Promise<
    Prisma.ListingGetPayload<{
      include: { user: true; feed: { include: { user: true } } };
    }>
  > {
    try {
      logger.debug(
        `[ListingService] create: Called by authenticatedUserId: ${authenticatedUserId} with data: ${JSON.stringify(
          data
        )}`
      );

      const feed = await prisma.feed.findFirst({
        where: { id: data.feedId, userId: authenticatedUserId },
      });

      if (!feed) {
        logger.error(
          `[ListingService] create: User ${authenticatedUserId} tried to create listing under unauthorized/non-existent feedId ${data.feedId}.`
        );
        throw new Error("Forbidden: Cannot create listing under this feed.");
      }

      let listingUserId = data.userId;
      if (listingUserId && listingUserId !== authenticatedUserId) {
        logger.warn(
          `[ListingService] create: Listing data's userId ${listingUserId} mismatches authenticated user ${authenticatedUserId}. Overriding Listing.userId.`
        );
        listingUserId = authenticatedUserId;
      } else if (!listingUserId) {
        listingUserId = authenticatedUserId;
      }

      const newListing = await prisma.listing.create({
        data: {
          casavaId: data.casavaId,
          sourceId: data.sourceId, // This is the FK to Source model
          title: data.title,
          description: data.description,
          addressStreet: data.address.street,
          addressCity: data.address.city,
          addressState: data.address.state,
          addressPostalCode: data.address.postalCode,
          addressCountry: data.address.country,
          price: data.price,
          availableFrom: new Date(data.availableFrom), // StandardizedListing should have Date objects
          availableTo: new Date(data.availableTo), // StandardizedListing should have Date objects
          rooms: data.rooms,
          bathrooms: data.bathrooms,
          amenities: data.amenities,
          contactMethod: data.contactMethod || ContactMethod.OTHER,
          images: data.images,
          parking: data.parking,
          genderPreference: data.genderPreference,
          postTime: data.postTime,
          postUrl: data.postUrl,
          source: data.source, // From augmented StandardizedListing
          intent: data.intent || ListingIntent.OFFERING,
          userId: listingUserId,
          feedId: data.feedId,
        },
        include: { user: true, feed: { include: { user: true } } },
      });
      logger.info(
        `[ListingService] create: Successfully created listing ${newListing.id} by userId: ${authenticatedUserId}.`
      );
      return newListing;
    } catch (error) {
      logger.error(
        `[ListingService] create: Error for userId ${authenticatedUserId}:`,
        error
      );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        logger.error(
          `[ListingService] create: Unique constraint failed. Listing with postUrl: ${data.postUrl} or casavaId: ${data.casavaId} might already exist. Target: ${error.meta?.target}`
        );
        throw new Error(`A listing with this URL or Casava ID already exists.`);
      }
      throw error;
    }
  },

  async update(
    id: string,
    data: Partial<StandardizedListing>,
    authenticatedUserId: string
  ): Promise<Prisma.ListingGetPayload<{
    include: { user: true; feed: { include: { user: true } } };
  }> | null> {
    try {
      logger.debug(
        `[ListingService] update: Called for listingId: ${id}, authenticatedUserId: ${authenticatedUserId} with data: ${JSON.stringify(
          data
        )}`
      );
      const existingListing = await this.findById(id, authenticatedUserId);

      if (!existingListing) {
        logger.warn(
          `[ListingService] update: Listing ${id} not found or not accessible for update by userId: ${authenticatedUserId}.`
        );
        return null;
      }

      let listingUserIdUpdate = data.userId;
      if (listingUserIdUpdate && listingUserIdUpdate !== authenticatedUserId) {
        logger.warn(
          `[ListingService] update: Attempt to change listing.userId on listing ${id} by ${authenticatedUserId} not allowed.`
        );
        listingUserIdUpdate = existingListing.userId || authenticatedUserId;
      }

      const prismaUpdateData: Prisma.ListingUpdateInput = {
        title: data.title,
        description: data.description,
        price: data.price,
        addressStreet: data.address?.street,
        addressCity: data.address?.city,
        addressState: data.address?.state,
        addressPostalCode: data.address?.postalCode,
        addressCountry: data.address?.country,
        availableFrom: data.availableFrom
          ? new Date(data.availableFrom)
          : undefined,
        availableTo: data.availableTo ? new Date(data.availableTo) : undefined,
        rooms: data.rooms,
        bathrooms: data.bathrooms,
        amenities: data.amenities,
        contactMethod: data.contactMethod,
        images: data.images,
        parking: data.parking,
        genderPreference: data.genderPreference,
        postTime: data.postTime,
        postUrl: data.postUrl,
        source: data.source,
        intent: data.intent,
        user: listingUserIdUpdate
          ? { connect: { id: listingUserIdUpdate } }
          : undefined,
        updatedAt: new Date(),
      };

      const updatedListing = await prisma.listing.update({
        where: { id: id },
        data: prismaUpdateData,
        include: { user: true, feed: { include: { user: true } } },
      });
      logger.info(
        `[ListingService] update: Successfully updated listing ${id} by userId: ${authenticatedUserId}.`
      );
      return updatedListing;
    } catch (error) {
      logger.error(
        `[ListingService] update: Error for listingId ${id}, userId ${authenticatedUserId}:`,
        error
      );
      throw error;
    }
  },

  async delete(id: string, authenticatedUserId: string): Promise<boolean> {
    try {
      logger.debug(
        `[ListingService] delete: Called for listingId: ${id}, authenticatedUserId: ${authenticatedUserId}`
      );
      const existingListing = await this.findById(id, authenticatedUserId);

      if (!existingListing) {
        logger.warn(
          `[ListingService] delete: Listing ${id} not found or not accessible for deletion by userId: ${authenticatedUserId}.`
        );
        return false;
      }

      await prisma.listing.delete({ where: { id: id } });
      logger.info(
        `[ListingService] delete: Successfully deleted listing ${id} by userId: ${authenticatedUserId}.`
      );
      return true;
    } catch (error) {
      logger.error(
        `[ListingService] delete: Error for listingId ${id}, userId ${authenticatedUserId}:`,
        error
      );
      throw error;
    }
  },
};
