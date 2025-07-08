import { prisma } from "../utils/prisma.js";
import {
  StandardizedListing,
  ListingSource,
  ContactMethod,
  ListingIntent,
} from "../types/listing.types.js";
import logger from "../utils/logger.js";
import { Prisma, Listing as PrismaListing } from "@prisma/client";
import crypto from "crypto";
import { dealRankService, FilterValues } from "./dealrank.service.js";

export const listingService = {
  async findAll(
    filters: any = {},
    userId: string
  ): Promise<{
    listings: Prisma.ListingGetPayload<{
      include: { user: true; feed: { include: { user: true } } };
    }>[];
    totalCount: number;
  }> {
    try {
      logger.info(
        `[ListingService] findAll: Called for userId: ${userId} with client filters: ${JSON.stringify(
          filters
        )}`
      );

      // Get feeds from cities the user has access to
      const userCityFeeds = await prisma.userCity.findMany({
        where: { userId: userId },
        include: {
          city: {
            include: {
              feeds: { select: { id: true, name: true } },
            },
          },
        },
      });

      if (userCityFeeds.length === 0) {
        logger.info(
          `[ListingService] findAll: User ${userId} has no city access. Returning empty list.`
        );
        return { listings: [], totalCount: 0 };
      }

      const feedIdsUserCanAccess = userCityFeeds.flatMap((uc) =>
        uc.city.feeds.map((feed) => feed.id)
      );

      const whereClause: Prisma.ListingWhereInput = {
        feedId: {
          in: feedIdsUserCanAccess,
        },
      };

      const {
        price_min, // from client: priceMin
        price_max, // from client: priceMax
        rooms,
        bathrooms,
        location, // Used by original code, can be part of keywords
        keywords, // New general keyword search
        availableFrom, // from client: startDate (ensure YYYY-MM-DD)
        availableTo, // from client: endDate (ensure YYYY-MM-DD)
        source, // ListingSource enum
        intent, // ListingIntent enum
        amenities, // Array of amenities
        feedId: clientRequestedSpecificFeedId,
        page = "1",
        pageSize = "12",
        sortBy = "date", // New: sorting option
        sortOrder = "desc", // New: sort order
      } = filters;

      const pageNum = parseInt(page as string, 10);
      const limit = parseInt(pageSize as string, 10);
      const skip = (pageNum - 1) * limit;

      // TODO: Price filter for string prices - needs custom logic to extract numeric values
      // from price strings like "$1200/month" for proper comparison
      // For now, price filtering is handled client-side or through other means

      // Rooms and Bathrooms
      if (rooms !== undefined && !isNaN(parseInt(rooms as string, 10))) {
        whereClause.rooms = { gte: parseInt(rooms as string, 10) }; // Assuming "X or more rooms"
      }
      if (bathrooms !== undefined && !isNaN(parseFloat(bathrooms as string))) {
        whereClause.bathrooms = { gte: parseFloat(bathrooms as string) }; // Assuming "X or more bathrooms"
      }

      // Keywords and Location search (combined for broader matching)
      const searchTerms: string[] = [];
      if (keywords && typeof keywords === "string" && keywords.trim() !== "") {
        searchTerms.push(...keywords.trim().split(/\s+/));
      }
      if (location && typeof location === "string" && location.trim() !== "") {
        searchTerms.push(...location.trim().split(/\s+/));
      }

      if (searchTerms.length > 0) {
        whereClause.OR = searchTerms.flatMap((term) => [
          { title: { contains: term, mode: "insensitive" } },
          { description: { contains: term, mode: "insensitive" } },
          { addressCity: { contains: term, mode: "insensitive" } },
          { addressStreet: { contains: term, mode: "insensitive" } }, // Added street
        ]);
      }

      // Date range filter
      if (
        availableFrom &&
        !isNaN(new Date(availableFrom as string).getTime())
      ) {
        whereClause.availableTo = {
          ...(whereClause.availableTo as Prisma.DateTimeFilter),
          gte: new Date(availableFrom as string),
        };
      }
      if (availableTo && !isNaN(new Date(availableTo as string).getTime())) {
        whereClause.availableFrom = {
          ...(whereClause.availableFrom as Prisma.DateTimeFilter),
          lte: new Date(availableTo as string),
        };
      }

      // Source and Intent filters
      if (
        source &&
        Object.values(ListingSource).includes(source as ListingSource)
      ) {
        whereClause.source = source as ListingSource;
      }
      if (
        intent &&
        ["OFFERING", "LOOKING"].includes(intent as string)
      ) {
        whereClause.intent = intent as string;
      }

      // TODO: Server-side amenities filter (if needed for performance)
      // Example: if (amenities && Array.isArray(amenities) && amenities.length > 0) {
      //   whereClause.amenities = { hasSome: amenities as string[] }; // Prisma array filter
      // }

      // Specific Feed ID filter
      if (
        clientRequestedSpecificFeedId &&
        typeof clientRequestedSpecificFeedId === "string" &&
        clientRequestedSpecificFeedId.trim() !== ""
      ) {
        const requestedFeed = clientRequestedSpecificFeedId.trim();
        if (feedIdsUserCanAccess.includes(requestedFeed)) {
          // If a specific feed is requested, it overrides the broader "in: feedIdsUserCanAccess"
          whereClause.feedId = requestedFeed;
        } else {
          logger.warn(
            `[ListingService] findAll: User ${userId} requested feedId ${requestedFeed} which they cannot access. Returning no listings.`
          );
          return { listings: [], totalCount: 0 };
        }
      }

      logger.debug(
        `[ListingService] findAll: Final Prisma whereClause: ${JSON.stringify(
          whereClause
        )}, skip: ${skip}, take: ${limit}`
      );

      // Determine if we need dealrank sorting
      const useDealRank = sortBy === "dealrank";

      // If using dealrank, fetch all matching listings first (without pagination)
      // Otherwise, use normal pagination
      const queryTakeLimit = useDealRank ? undefined : limit;
      const querySkip = useDealRank ? undefined : skip;

      // Determine orderBy based on sortBy
      let orderBy: Prisma.ListingOrderByWithRelationInput[] = [
        { createdAt: "desc" },
        { id: "asc" },
      ];
      if (!useDealRank) {
        switch (sortBy) {
          case "price":
            orderBy = [
              { price: sortOrder === "asc" ? "asc" : "desc" },
              { id: "asc" },
            ];
            break;
          case "rooms":
            orderBy = [
              { rooms: sortOrder === "asc" ? "asc" : "desc" },
              { id: "asc" },
            ];
            break;
          case "date":
          default:
            orderBy = [
              { createdAt: sortOrder === "asc" ? "asc" : "desc" },
              { id: "asc" },
            ];
            break;
        }
      }

      const [listings, totalCount] = await prisma.$transaction([
        prisma.listing.findMany({
          where: whereClause,
          orderBy: orderBy,
          skip: querySkip,
          take: queryTakeLimit,
          include: {
            user: true,
            feed: {
              include: {
                user: true,
              },
            },
          },
        }),
        prisma.listing.count({
          where: whereClause,
        }),
      ]);

      // If using dealrank, apply ranking and then paginate
      if (useDealRank && listings.length > 0) {
        logger.info(
          `[ListingService] Applying DealRank to ${listings.length} listings`
        );

        // Convert filters to FilterValues for dealrank service
        const dealRankFilters: FilterValues = {
          priceRange: {
            min: price_min ? parseFloat(price_min as string) : undefined,
            max: price_max ? parseFloat(price_max as string) : undefined,
          },
          bedrooms: {
            min: rooms ? parseInt(rooms as string, 10) : undefined,
          },
          bathrooms: {
            min: bathrooms ? parseFloat(bathrooms as string) : undefined,
          },
          location: location as string,
          moveInDate: availableFrom as string,
          amenities: amenities as string[],
          sortBy: "dealrank",
          sortOrder: sortOrder as "asc" | "desc",
        };

        // Convert Prisma listings to StandardizedListing format
        const standardizedListings: StandardizedListing[] = listings.map(
          (listing) => ({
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
            price: listing.price.toString(),
            availableFrom: listing.availableFrom,
            availableTo: listing.availableTo,
            rooms: listing.rooms,
            bathrooms: listing.bathrooms,
            amenities: listing.amenities,
            contactMethod: listing.contactMethod as ContactMethod,
            images: listing.images,
            parking: listing.parking,
            genderPreference: listing.genderPreference,
            postTime: listing.postTime,
            postUrl: listing.postUrl,
            source: listing.source as ListingSource,
            intent: listing.intent as ListingIntent,
            isSubleaseListing: true, // Listings from database are assumed to be valid sublease listings
            feedId: listing.feedId,
            userId: listing.userId,
          })
        );

        // Apply dealrank
        const rankedListings = await dealRankService.rankListings(
          standardizedListings,
          dealRankFilters
        );

        // Apply pagination to ranked results
        const paginatedRankedListings = rankedListings.slice(
          skip,
          skip + limit
        );

        // Convert back to Prisma format with additional dealrank data
        const finalListings = paginatedRankedListings.map((rankedListing) => {
          const originalListing = listings.find(
            (l) => l.casavaId === rankedListing.casavaId
          );
          return {
            ...originalListing!,
            dealScore: rankedListing.dealScore,
            dealScoreBreakdown: rankedListing.dealScoreBreakdown,
            dealMatchReasons: rankedListing.dealMatchReasons,
            dealConcerns: rankedListing.dealConcerns,
            dealBiasWarnings: rankedListing.dealBiasWarnings,
          };
        });

        logger.info(
          `[ListingService] findAll: Returning ${finalListings.length} ranked listings for page ${pageNum} (total: ${totalCount}) for user ${userId}.`
        );
        return { listings: finalListings, totalCount };
      }

      logger.info(
        `[ListingService] findAll: Returning ${listings.length} listings for page ${pageNum} (total: ${totalCount}) for user ${userId}.`
      );
      return { listings, totalCount };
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
      // Get feeds from cities the user has access to
      const userCityFeeds = await prisma.userCity.findMany({
        where: { userId: userId },
        include: {
          city: {
            include: {
              feeds: { select: { id: true } },
            },
          },
        },
      });

      if (userCityFeeds.length === 0) {
        logger.info(
          `[ListingService] findById: User ${userId} has no city access.`
        );
        return null;
      }

      const feedIds = userCityFeeds.flatMap((uc) =>
        uc.city.feeds.map((feed) => feed.id)
      );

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

  async findByUserId(requestingUserId: string): Promise<
    Prisma.ListingGetPayload<{
      include: { user: true; feed: { include: { user: true } } };
    }>[]
  > {
    try {
      logger.debug(
        `[ListingService] findByUserId: Called for requestingUserId: ${requestingUserId}`
      );

      // Get feeds from cities the user has access to
      const userCityFeeds = await prisma.userCity.findMany({
        where: { userId: requestingUserId },
        include: {
          city: {
            include: {
              feeds: { select: { id: true } },
            },
          },
        },
      });

      if (userCityFeeds.length === 0) {
        logger.info(
          `[ListingService] findByUserId: User ${requestingUserId} has no city access.`
        );
        return [];
      }

      const feedIds = userCityFeeds.flatMap((uc) =>
        uc.city.feeds.map((feed) => feed.id)
      );

      const listings = await prisma.listing.findMany({
        where: { feedId: { in: feedIds } },
        include: { user: true, feed: { include: { user: true } } },
        orderBy: { createdAt: "desc" },
      });
      logger.info(
        `[ListingService] findByUserId: Found ${listings.length} listings for requestingUserId: ${requestingUserId}.`
      );
      return listings;
    } catch (error) {
      logger.error(
        `[ListingService] findByUserId: Error for requestingUserId ${requestingUserId}:`,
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

      // Check if user has access to this feed through city associations
      const userCityFeeds = await prisma.userCity.findMany({
        where: { userId: authenticatedUserId },
        include: {
          city: {
            include: {
              feeds: { select: { id: true } },
            },
          },
        },
      });

      const feedIdsUserCanAccess = userCityFeeds.flatMap((uc) =>
        uc.city.feeds.map((feed) => feed.id)
      );

      if (!feedIdsUserCanAccess.includes(data.feedId)) {
        logger.error(
          `[ListingService] create: User ${authenticatedUserId} tried to create listing under unauthorized feedId ${data.feedId}.`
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
          id: crypto.randomUUID(),
          casavaId: data.casavaId,
          sourceId: data.sourceId,
          title: data.title,
          description: data.description,
          addressStreet: data.address.street,
          addressCity: data.address.city,
          addressState: data.address.state,
          addressPostalCode: data.address.postalCode,
          addressCountry: data.address.country,
          price:
            typeof data.price === "string"
              ? data.price
              : typeof data.price === "number"
              ? String(data.price)
              : "N/A",
          availableFrom: new Date(data.availableFrom),
          availableTo: new Date(data.availableTo),
          rooms: data.rooms,
          bathrooms: data.bathrooms,
          amenities: data.amenities,
          contactMethod: data.contactMethod || "OTHER",
          images: data.images,
          parking: data.parking,
          genderPreference: data.genderPreference,
          postTime: data.postTime, // Should be ISO string from Zod transform
          postUrl: data.postUrl,
          source: data.source,
          intent: data.intent || "OFFERING",
          userId: listingUserId,
          feedId: data.feedId,
          updatedAt: new Date(),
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
        error.code === "P2002" // Unique constraint violation
      ) {
        logger.error(
          `[ListingService] create: Unique constraint failed. Listing with postUrl: ${data.postUrl} or casavaId: ${data.casavaId} might already exist. Target: ${error.meta?.target}`
        );
        // Consider which field is more likely to be the source of conflict for the error message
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
        ...(data.title && { title: data.title }),
        ...(data.description && { description: data.description }),
        ...(data.price !== undefined && {
          price:
            typeof data.price === "string"
              ? data.price
              : typeof data.price === "number"
              ? String(data.price)
              : "N/A",
        }),
        ...(data.address?.street && { addressStreet: data.address.street }),
        ...(data.address?.city && { addressCity: data.address.city }),
        ...(data.address?.state && { addressState: data.address.state }),
        ...(data.address?.postalCode !== undefined && {
          addressPostalCode: data.address.postalCode,
        }),
        ...(data.address?.country && { addressCountry: data.address.country }),
        ...(data.availableFrom && {
          availableFrom: new Date(data.availableFrom),
        }),
        ...(data.availableTo && { availableTo: new Date(data.availableTo) }),
        ...(data.rooms !== undefined && { rooms: data.rooms }),
        ...(data.bathrooms !== undefined && { bathrooms: data.bathrooms }),
        ...(data.amenities && { amenities: data.amenities }),
        ...(data.contactMethod && { contactMethod: data.contactMethod }),
        ...(data.images && { images: data.images }),
        ...(data.parking !== undefined && { parking: data.parking }),
        ...(data.genderPreference && {
          genderPreference: data.genderPreference,
        }),
        ...(data.postTime && { postTime: data.postTime }), // Expecting ISO string
        ...(data.postUrl && { postUrl: data.postUrl }),
        ...(data.source && { source: data.source }),
        ...(data.intent && { intent: data.intent }),
        ...(listingUserIdUpdate && {
          user: { connect: { id: listingUserIdUpdate } },
        }),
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
