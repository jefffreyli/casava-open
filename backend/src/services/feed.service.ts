import {
  ListingSource,
  Feed as PrismaFeed,
  InitialScrapeStatus,
  ScrapeStatus,
  Prisma,
  Source as PrismaSource,
  Listing as PrismaListing,
} from "@prisma/client";
import { StandardizedListing } from "../types/listing.types.js";
import { getScraper } from "../sources/scraperFactory.js";
import { batchProcessListings } from "./processing/processing.service.js";
import { prisma } from "../utils/prisma.js";
import logger from "../utils/logger.js";
import crypto from "crypto";
import { craigslistMapper } from "../utils/craigslistMapper.js";
import { getFacebookGroupForCity } from "../config/facebook-groups.js";
import pLimit from "p-limit";
import {
  findOrCreateCity,
  createUserCityAssociation,
  getCityFeeds,
} from "./city.service.js";

/**
 * Create or access city feeds - checks for existing feeds first
 * This is the new main function that implements city-based feed sharing
 */
export async function createCityFeeds(
  name: string,
  destination: string, // city name from Places API (e.g., "New York, NY, USA")
  userId: string
): Promise<{
  feeds: PrismaFeed[];
  listings: PrismaListing[];
  isNewCity: boolean;
}> {
  logger.info(
    `[FeedService] User ${userId} requesting access to city: "${destination}"`
  );

  // Step 1: Find or create the city
  const city = await findOrCreateCity({
    displayName: destination,
    // TODO: Add placeId, country, state from frontend Places API response
  });

  // Step 2: Create user-city association (gives user access to city feeds)
  await createUserCityAssociation(userId, city.id);

  // Step 3: Check if feeds already exist for this city
  const existingFeeds = await prisma.feed.findMany({
    where: { cityId: city.id },
    include: {
      source: true,
      _count: { select: { listings: true } },
    },
  });

  let allListings: PrismaListing[] = [];
  let isNewCity = false;

  if (existingFeeds.length > 0) {
    logger.info(
      `[FeedService] Found ${existingFeeds.length} existing feeds for ${city.displayName}. Sharing with user.`
    );

    // Get recent listings from existing feeds
    const recentListings = await prisma.listing.findMany({
      where: {
        feedId: { in: existingFeeds.map((f) => f.id) },
      },
      orderBy: { createdAt: "desc" },
      take: 50, // Return recent listings for immediate display
    });

    allListings = recentListings;
  } else {
    logger.info(
      `[FeedService] No existing feeds for ${city.displayName}. Creating new feeds...`
    );
    isNewCity = true;

    // Step 4: Create feeds for this new city
    const createdFeeds = await createFeedsForCity(city, name, userId);
    allListings = []; // New feeds start with no listings

    logger.info(
      `[FeedService] Successfully created ${createdFeeds.length} new feed(s) for ${city.displayName}`
    );
  }

  // Step 5: Get all feeds user has access to for this city
  const userAccessibleFeeds = await getCityFeeds(userId, city.id);

  return {
    feeds: userAccessibleFeeds,
    listings: allListings,
    isNewCity,
  };
}

/**
 * Create all available feeds for a city (Craigslist + Facebook + Airbnb + RedNote) in parallel
 */
async function createFeedsForCity(
  city: any,
  namePrefix: string,
  creatorUserId: string
): Promise<PrismaFeed[]> {
  logger.info(
    `[FeedService] Creating feeds in parallel for ${city.displayName}: Craigslist + Facebook + Airbnb + RedNote`
  );

  // Prepare all feed creation promises
  const feedPromises: Promise<PrismaFeed | null>[] = [];

  // Craigslist feed
  const craigslistUrl = craigslistMapper.generateSubletUrl(city.displayName);
  if (craigslistUrl) {
    logger.info(`[FeedService] Queuing Craigslist feed creation for ${city.displayName}`);
    feedPromises.push(
      createSingleFeed(
        `${namePrefix} - Craigslist`,
        craigslistUrl,
        creatorUserId,
        city
      ).then(result => result.feed).catch(error => {
        logger.error(
          `[FeedService] Error creating Craigslist feed for ${city.displayName}: ${error.message}`
        );
        return null;
      })
    );
  } else {
    logger.warn(
      `[FeedService] No Craigslist URL mapping found for city: ${city.displayName}`
    );
  }

  // Facebook Apify feed
  const facebookUrl = getFacebookGroupForCity(city.displayName);
  if (facebookUrl) {
    logger.info(`[FeedService] Queuing Facebook Apify feed creation for ${city.displayName}`);
    feedPromises.push(
      createSingleFeed(
        `${namePrefix} - Facebook`,
        facebookUrl,
        creatorUserId,
        city
      ).then(result => result.feed).catch(error => {
        logger.error(
          `[FeedService] Error creating Facebook Apify feed for ${city.displayName}: ${error.message}`
        );
        return null;
      })
    );
  } else {
    logger.info(
      `[FeedService] No Facebook group configured for city: ${city.displayName}`
    );
  }

  // Airbnb feed
  const airbnbUrl = generateAirbnbSearchUrl(city.displayName);
  if (airbnbUrl) {
    logger.info(`[FeedService] Queuing Airbnb feed creation for ${city.displayName}`);
    feedPromises.push(
      createSingleFeed(
        `${namePrefix} - Airbnb`,
        airbnbUrl,
        creatorUserId,
        city
      ).then(result => result.feed).catch(error => {
        logger.error(
          `[FeedService] Error creating Airbnb feed for ${city.displayName}: ${error.message}`
        );
        return null;
      })
    );
  } else {
    logger.warn(
      `[FeedService] Could not generate Airbnb URL for city: ${city.displayName}`
    );
  }

  // RedNote feed
  const rednoteConfig = generateRedNoteSearchConfig(city.displayName);
  if (rednoteConfig) {
    logger.info(`[FeedService] Queuing RedNote feed creation for ${city.displayName}`);
    feedPromises.push(
      createSingleFeed(
        `${namePrefix} - RedNote`,
        rednoteConfig.url,
        creatorUserId,
        city
      ).then(result => result.feed).catch(error => {
        logger.error(
          `[FeedService] Error creating RedNote feed for ${city.displayName}: ${error.message}`
        );
        return null;
      })
    );
  } else {
    logger.info(
      `[FeedService] No RedNote configuration available for city: ${city.displayName}`
    );
  }

  // Execute all feed creations in parallel
  logger.info(
    `[FeedService] Starting ${feedPromises.length} feed creation(s) in parallel for ${city.displayName}`
  );
  
  const results = await Promise.allSettled(feedPromises);
  const createdFeeds: PrismaFeed[] = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value) {
      createdFeeds.push(result.value);
      logger.info(
        `[FeedService] Successfully created feed ${index + 1}: ${result.value.name} (ID: ${result.value.id})`
      );
    } else if (result.status === 'rejected') {
      logger.error(
        `[FeedService] Feed creation ${index + 1} failed: ${result.reason}`
      );
    }
  });

  if (createdFeeds.length === 0) {
    throw new Error(`No feeds could be created for city: ${city.displayName}`);
  }

  logger.info(
    `[FeedService] Successfully created ${createdFeeds.length} out of ${feedPromises.length} possible feeds for ${city.displayName}. All scraping processes have started in parallel.`
  );

  return createdFeeds;
}

/**
 * Generate Airbnb search URL for a city
 * Airbnb scraper uses location search strings instead of URLs
 */
function generateAirbnbSearchUrl(cityDisplayName: string): string | null {
  if (!cityDisplayName || typeof cityDisplayName !== "string") {
    logger.warn(
      `[FeedService] Received invalid city name for Airbnb URL generation: ${cityDisplayName}`
    );
    return null;
  }

  // Extract the primary location (before the first comma)
  const primaryLocation = cityDisplayName.split(",")[0].trim();

  if (!primaryLocation) {
    logger.warn(
      `[FeedService] Could not extract primary location from city name: ${cityDisplayName}`
    );
    return null;
  }

  // For Airbnb, we use the full city display name as the search location
  // This provides better context for the Apify scraper
  logger.info(
    `[FeedService] Generated Airbnb search URL for city: ${cityDisplayName}`
  );

  return cityDisplayName;
}

/**
 * Generate RedNote search configuration for a city
 * RedNote scraper uses keywords and location for searching
 */
function generateRedNoteSearchConfig(cityDisplayName: string): { url: string; config: any } | null {
  if (!cityDisplayName || typeof cityDisplayName !== "string") {
    logger.warn(
      `[FeedService] Received invalid city name for RedNote configuration generation: ${cityDisplayName}`
    );
    return null;
  }

  // Extract the primary location (before the first comma)
  const primaryLocation = cityDisplayName.split(",")[0].trim().toLowerCase();

  if (!primaryLocation) {
    logger.warn(
      `[FeedService] Could not extract primary location from city name: ${cityDisplayName}`
    );
    return null;
  }

  // Map supported cities to Chinese sublease keywords only
  const cityKeywordMap: { [key: string]: string[] } = {
    // Seattle (matches "Seattle, WA, USA")
    "seattle": ["西雅图转租"],
    
    // New York (matches "New York, NY, USA") 
    "new york": ["纽约转租"],
    
    // San Francisco (matches "San Francisco, CA, USA")
    "san francisco": ["旧金山转租"],
  };

  // Find matching keywords for the city
  let keywords: string[] = [];
  for (const [cityKey, cityKeywords] of Object.entries(cityKeywordMap)) {
    if (primaryLocation.includes(cityKey)) {
      keywords = cityKeywords;
      break;
    }
  }

  // If no specific city match found, use generic sublease keywords
  if (keywords.length === 0) {
    logger.warn(
      `[FeedService] No Chinese keywords found for city: ${primaryLocation}. Using generic sublease keywords.`
    );
    keywords = ["转租"];
  }

  logger.info(
    `[FeedService] Generated RedNote search config for: "${primaryLocation}" with Chinese keywords: ${keywords.join(", ")}`
  );

  // Create RedNote search configuration
  const config = {
    location: primaryLocation,
    keywords: keywords,
    maxPosts: 20,
  };

  // Return a pseudo-URL that encodes the search configuration
  const searchParams = new URLSearchParams({
    location: primaryLocation,
    keywords: config.keywords.join(","),
    maxPosts: config.maxPosts.toString(),
  });
  
  return {
    url: `rednote-search://housing?${searchParams.toString()}`,
    config,
  };
}

/**
 * Original createFeed function - now creates multiple feeds
 * Keeping for backward compatibility but redirects to createCityFeeds
 */
export async function createFeed(
  name: string,
  destination: string,
  userId: string
): Promise<{ feed: PrismaFeed; listings: PrismaListing[] }> {
  // For backward compatibility, use the new function but return only the first feed
  const result = await createCityFeeds(name, destination, userId);

  if (result.feeds.length === 0) {
    throw new Error(
      `No feeds could be created for destination: ${destination}`
    );
  }

  // Return the first feed (likely Craigslist) for backward compatibility
  return { feed: result.feeds[0], listings: result.listings };
}

/**
 * Create a single feed for a specific URL
 * This is the refactored original createFeed function
 */
async function createSingleFeed(
  name: string,
  sourceUrl: string,
  userId: string,
  city: any // City object with id, displayName, etc.
): Promise<{ feed: PrismaFeed; listings: PrismaListing[] }> {
  logger.info(
    `Attempting to create feed with name "${name}" (URL: ${sourceUrl}), User ID: ${userId}`
  );
  let newFeedRecord: PrismaFeed | null = null;

  try {
    let baseUrl: string;
    let feedSourceType: string;
    let sourceDisplayName: string;
    let sourceCity: string;

    // Check if this is an Airbnb feed (by name) first
    if (name.includes("Airbnb")) {
      feedSourceType = "airbnb";
      sourceCity = city.displayName;
      sourceDisplayName = `Airbnb - ${city.displayName}`;
      baseUrl = sourceUrl; // For Airbnb, the sourceUrl is just the place name
    } else if (name.includes("RedNote") || sourceUrl.startsWith("rednote-search://")) {
      feedSourceType = "rednote-apify";
      sourceCity = city.displayName;
      sourceDisplayName = `RedNote - ${city.displayName}`;
      baseUrl = sourceUrl; // For RedNote, the sourceUrl is the search configuration
    } else {
      // Handle URL-based sources (Craigslist, Facebook)
      const urlObject = new URL(sourceUrl);
      // Basic normalization for Craigslist, Facebook URLs might not need this.
      if (sourceUrl.includes("craigslist.org")) {
        urlObject.searchParams.delete("format"); // Craigslist specific
        urlObject.hash = "";
      }
      baseUrl = urlObject.toString();

      if (baseUrl.includes("facebook.com/groups/")) {
        feedSourceType = "facebook-apify";
        // Extract group name or use a generic name if hard to get
        const groupPathMatch = baseUrl.match(
          /facebook\.com\/groups\/([^/?#]+)/
        );
        const groupIdentifier = groupPathMatch
          ? groupPathMatch[1]
          : "UnknownGroup";
        sourceDisplayName = `Facebook Group - ${groupIdentifier}`;
        // Use the city's display name for consistency
        sourceCity = city.displayName;
      } else if (baseUrl.includes("craigslist.org")) {
        feedSourceType = "craigslist";
        sourceCity = city.displayName; // Use consistent city name
        sourceDisplayName = `Craigslist - ${city.displayName}`;
      } else {
        // Default or throw error for unsupported URL
        logger.error(
          `[FeedService] Unsupported URL type for feed creation: ${sourceUrl}`
        );
        throw new Error(
          "Unsupported feed URL type. Only Craigslist, Facebook Group, and Airbnb URLs are supported."
        );
      }
    }

    const feedInternalId = crypto.randomBytes(12).toString("hex");
    // Note: sourceUrlHostname is only available for URL-based sources, not Airbnb

    let sourceRecord = await prisma.source.findUnique({
      where: { url: baseUrl }, // Unique by the exact URL provided for the feed
    });

    if (!sourceRecord) {
      sourceRecord = await prisma.source.create({
        data: {
          type: feedSourceType,
          name: sourceDisplayName,
          url: baseUrl, // Storing the potentially normalized URL as the unique key for the Source
          city: sourceCity, // City derived based on source type
        },
      });
      logger.info(
        `Created new Source record with ID: ${sourceRecord.id} of type ${feedSourceType}`
      );
    } else {
      logger.info(
        `Using existing Source record with ID: ${sourceRecord.id} of type ${sourceRecord.type}`
      );
      // Ensure existing source type matches detected type
      if (sourceRecord.type !== feedSourceType) {
        logger.warn(
          `[FeedService] Mismatch between detected feed type (${feedSourceType}) and existing source type (${sourceRecord.type}) for URL ${baseUrl}. Updating source type.`
        );
        sourceRecord = await prisma.source.update({
          where: { id: sourceRecord.id },
          data: {
            type: feedSourceType,
            name: sourceDisplayName,
            city: sourceCity,
          },
        });
      }
    }

    newFeedRecord = await prisma.feed.create({
      data: {
        id: feedInternalId,
        name: name,
        url: baseUrl, // Store the (potentially normalized) URL in the Feed model as well
        userId,
        sourceId: sourceRecord.id,
        cityId: city.id, // Link feed to city
        initialScrapeStatus: InitialScrapeStatus.PENDING,
        initialScrapeProgress: 0,
        initialScrapeMessage: "Queued for processing...",
        initialScrapeStartedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE,
        cronEnabled: true,
        lastScrapedFirstPageSnapshot: [],
      },
    });
    logger.info(
      `Successfully created Feed record with ID: ${newFeedRecord.id}, Name: "${newFeedRecord.name}", Type: ${feedSourceType}, Initial Status: PENDING, Cron Enabled: true`
    );

    // Asynchronously start scraping and processing using the new scraper architecture
    processInitialFeedScraping(
      baseUrl,
      newFeedRecord.id,
      userId,
      sourceRecord,
      feedSourceType
    )
      .then(async (processedListingsFromScraper) => {
        // Mark as async
        logger.info(
          `[FeedService] Initial scrape for feed ${
            newFeedRecord!.id
          } (Type: ${feedSourceType}) completed in background. Found ${
            processedListingsFromScraper.length
          } listings.`
        );
        if (newFeedRecord) {
          // Need to fetch the full feed object with its source for fetchLatestListingIdentifiersFromFeed
          const fullFeedForSnapshot = await prisma.feed.findUnique({
            where: { id: newFeedRecord.id },
            include: { source: true },
          });
          if (fullFeedForSnapshot) {
            const scraper = getScraper(fullFeedForSnapshot.source);
            scraper
              .getLatestItems(fullFeedForSnapshot.source, 10)
              .then((rawItems) => {
                const snapshot = rawItems.map((item) => item.url);
                if (snapshot.length > 0 && newFeedRecord) {
                  updateFeedSnapshot(newFeedRecord.id, snapshot);
                }
              })
              .catch((err: Error) =>
                logger.error(
                  `[FeedService] Error fetching initial snapshot for ${
                    newFeedRecord!.id
                  }: ${err.message}`
                )
              );
          }
        }
      })
      .catch(async (error) => {
        logger.error(
          `[FeedService] Background initial scrape for feed ${
            newFeedRecord!.id
          } (Type: ${feedSourceType}) failed: ${(error as Error).message}`,
          { stack: (error as Error).stack }
        );
        await prisma.feed.update({
          where: { id: newFeedRecord!.id },
          data: {
            initialScrapeStatus: InitialScrapeStatus.FAILED,
            initialScrapeMessage: `Background processing failed: ${(
              error as Error
            ).message.substring(0, 250)}`,
            initialScrapeEndedAt: new Date(),
            scrapeStatus: ScrapeStatus.IDLE,
          },
        });
      });

    return { feed: newFeedRecord, listings: [] };
  } catch (error) {
    logger.error(
      `[FeedService] Error in createFeed service for URL "${sourceUrl}", User ID "${userId}": ${
        (error as Error).message
      }`,
      { stack: (error as Error).stack }
    );
    if (newFeedRecord?.id) {
      await prisma.feed.update({
        where: { id: newFeedRecord.id },
        data: {
          initialScrapeStatus: InitialScrapeStatus.FAILED,
          initialScrapeMessage: `Setup failed: ${(
            error as Error
          ).message.substring(0, 250)}`,
          initialScrapeEndedAt: new Date(),
        },
      });
    }
    throw error;
  }
}

// ... (other functions in feed.service.ts like getFeedById, updateFeed, etc., remain mostly unchanged but ensure they include the `source` when fetching feeds if needed by other parts of the system)

export async function getFeedById(
  feedId: string,
  userId: string
): Promise<
  (PrismaFeed & { source: PrismaSource; _count: { listings: number } }) | null
> {
  // Adjusted return type
  logger.debug(`Fetching feed by ID: ${feedId} for User ID: ${userId}`);
  try {
    // Check if user has access to this feed through city-based access model
    const feed = await prisma.feed.findFirst({
      where: {
        id: feedId,
        city: {
          userCities: {
            some: {
              userId: userId,
            },
          },
        },
      },
      include: {
        source: true, // Crucial for knowing the type (Craigslist/Facebook)
        listings: {
          // Optional: include some recent listings if needed directly
          orderBy: { createdAt: "desc" },
          take: 5,
        },
        _count: { select: { listings: true } },
      },
    });
    if (feed) {
      logger.info(
        `Feed found: ${feed.id}, Name: ${feed.name}, Type: ${feed.source.type}`
      );
    } else {
      logger.warn(
        `Feed not found or not authorized for ID: ${feedId}, User ID: ${userId}`
      );
    }
    return feed;
  } catch (error) {
    logger.error(
      `Error getting feed by ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}

export async function getActiveCronFeeds(): Promise<
  (PrismaFeed & {
    user: { email: string | null } | null;
    source: PrismaSource;
  })[]
> {
  logger.debug("[FeedService] Fetching active cron-enabled feeds.");
  try {
    const feeds = await prisma.feed.findMany({
      where: {
        cronEnabled: true,
        // Optionally filter by nextScrapeAt <= now if you manage that field actively
      },
      include: {
        user: { select: { email: true } }, // To get user's email for notifications
        source: true, // To get the source URL and TYPE for scraping
      },
    });
    logger.info(
      `[FeedService] Found ${feeds.length} active cron-enabled feeds.`
    );
    return feeds;
  } catch (error) {
    logger.error(
      `[FeedService] Error fetching active cron feeds: ${
        (error as Error).message
      }`
    );
    throw error; // Re-throw to be handled by cron job
  }
}

// --- Other existing functions like updateFeed, getUserFeeds, deleteFeed, updateFeedSnapshot, updateFeedStatus remain largely the same ---
// Ensure getUserFeeds also includes the source type.
export async function getUserFeeds(userId: string): Promise<
  (PrismaFeed & {
    source: PrismaSource;
    city: any;
    _count: { listings: number };
  })[]
> {
  logger.debug(`Fetching all feeds for User ID: ${userId}`);
  try {
    // Get feeds from cities the user has access to
    const userCities = await prisma.userCity.findMany({
      where: { userId },
      include: {
        city: {
          include: {
            feeds: {
              include: {
                source: true,
                city: true,
                _count: {
                  select: { listings: true },
                },
              },
            },
          },
        },
      },
    });

    // Flatten feeds from all cities
    const feeds = userCities.flatMap((uc) => uc.city.feeds);

    logger.info(
      `Found ${feeds.length} feeds across ${userCities.length} cities for User ID: ${userId}.`
    );
    return feeds;
  } catch (error) {
    logger.error(
      `Error getting user feeds for User ID ${userId}: ${
        (error as Error).message
      }`
    );
    throw error;
  }
}

// updateFeed, deleteFeed, updateFeedSnapshot, updateFeedStatus remain unchanged from your provided code
// For brevity, I'm not re-listing them here, but they should be in the actual file.
export async function updateFeed(
  feedId: string,
  userId: string,
  data: {
    name?: string;
    url?: string;
    cronEnabled?: boolean;
    cronSchedule?: string;
  }
): Promise<PrismaFeed | null> {
  logger.info(
    `Updating feed ID: ${feedId} for User ID: ${userId} with data: ${JSON.stringify(
      data
    )}`
  );
  try {
    // Check if user has access to this feed through city-based access model
    const existingFeed = await prisma.feed.findFirst({
      where: {
        id: feedId,
        city: {
          userCities: {
            some: {
              userId: userId,
            },
          },
        },
      },
    });

    if (!existingFeed) {
      logger.warn(
        `Feed not found or user ${userId} not authorized to update feed ${feedId}.`
      );
      return null;
    }

    const updateData: Partial<Prisma.FeedUpdateInput> = {
      updatedAt: new Date(),
    };
    if (data.name) updateData.name = data.name;
    if (data.url) {
      // If URL changes, we might need to re-evaluate the source.
      updateData.url = data.url;
      // Potentially re-detect source type and update sourceId if URL changes significantly
      // For now, keeping it simple: if URL changes, user should be aware of source implications.
    }
    if (data.cronEnabled !== undefined)
      updateData.cronEnabled = data.cronEnabled;
    if (data.cronSchedule) updateData.cronSchedule = data.cronSchedule;

    const updatedFeed = await prisma.feed.update({
      where: { id: feedId },
      data: updateData,
      include: { source: true }, // Include source for immediate feedback if needed
    });
    logger.info(`Feed ${feedId} updated successfully.`);
    return updatedFeed;
  } catch (error) {
    logger.error(
      `Error updating feed ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}

export async function deleteFeed(
  feedId: string,
  userId: string
): Promise<boolean> {
  logger.info(`Attempting to delete feed ID: ${feedId} for User ID: ${userId}`);
  try {
    // Check if user has access to this feed through city-based access model
    const feed = await prisma.feed.findFirst({
      where: {
        id: feedId,
        city: {
          userCities: {
            some: {
              userId: userId,
            },
          },
        },
      },
      include: {
        city: true,
      },
    });

    if (!feed) {
      logger.warn(
        `Feed ${feedId} not found or user ${userId} not authorized to delete.`
      );
      return false;
    }

    // Prisma cascading delete should handle listings if schema is set up correctly.
    // Explicitly deleting listings first if not using cascade or for logging:
    const deletedListings = await prisma.listing.deleteMany({
      where: { feedId: feedId },
    });
    logger.info(
      `${deletedListings.count} listings associated with feed ${feedId} deleted.`
    );

    await prisma.feed.delete({
      where: { id: feedId },
    });
    logger.info(`Feed ${feedId} deleted successfully.`);
    // Optionally, check if the Source record is still used by other feeds. If not, it could be deleted.
    // This adds complexity, so typically sources are kept.
    return true;
  } catch (error) {
    logger.error(
      `Error deleting feed ID ${feedId}: ${(error as Error).message}`
    );
    throw error;
  }
}

export async function updateFeedSnapshot(
  feedId: string,
  snapshot: string[]
): Promise<void> {
  logger.info(
    `[FeedService] Updating snapshot for feed ID: ${feedId}. Snapshot size: ${snapshot.length}`
  );
  try {
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        lastScrapedFirstPageSnapshot: snapshot,
        lastScrapedAt: new Date(), // Also update lastScrapedAt time
      },
    });
    logger.debug(
      `[FeedService] Snapshot updated successfully for feed ID: ${feedId}.`
    );
  } catch (error) {
    logger.error(
      `[FeedService] Error updating snapshot for feed ID ${feedId}: ${
        (error as Error).message
      }`
    );
  }
}

export async function updateFeedStatus(
  feedId: string,
  status: ScrapeStatus,
  message?: string
): Promise<void> {
  logger.info(
    `[FeedService] Updating status for feed ID: ${feedId} to ${status}. Message: ${
      message || "N/A"
    }`
  );
  try {
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        scrapeStatus: status,
        ...(message && { lastScrapeError: message }),
        ...((status === ScrapeStatus.SUCCESS ||
          status === ScrapeStatus.IDLE) && { lastScrapeError: null }),
      },
    });
  } catch (error) {
    logger.error(
      `[FeedService] Error updating status for feed ID ${feedId}: ${
        (error as Error).message
      }`
    );
  }
}

async function processInitialFeedScraping(
  sourceUrl: string,
  feedId: string,
  userId: string,
  sourceRecord: PrismaSource,
  feedSourceType: string
): Promise<StandardizedListing[]> {
  logger.info(
    `[FeedService] Processing initial feed scraping for ${feedId} (Type: ${feedSourceType})`
  );

  try {
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FETCHING_LISTINGS,
        initialScrapeProgress: 10,
        initialScrapeMessage: "Gathering initial listings from source...",
      },
    });

    // Get the appropriate scraper for this source type
    const scraper = getScraper(sourceRecord);

    // Get raw items from the source
    const rawItems = await scraper.getLatestItems(sourceRecord, 15);

    if (rawItems.length === 0) {
      logger.info(`[FeedService] No items found for feed ${feedId}`);
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.COMPLETED,
          initialScrapeProgress: 100,
          initialScrapeMessage: "No listings found at the source URL.",
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
          lastScrapedAt: new Date(),
        },
      });
      return [];
    }

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeProgress: 20,
        initialScrapeMessage: `Found ${rawItems.length} potential listings. Fetching details...`,
      },
    });

    // Get detailed information for each item using parallel processing
    const detailedItems = [];
    const limit = pLimit(3); // Process up to 3 items in parallel
    let completedCount = 0;

    const processItem = async (rawItem: any, index: number) => {
      try {
        const detail = await scraper.getItemDetails(rawItem, feedId);
        if (detail.scrapedSuccessfully) {
          if (scraper.normalize) {
            const normalized = await scraper.normalize(
              detail,
              feedId,
              userId,
              sourceRecord.city
            );
            return normalized;
          } else {
            // Fallback normalization
            return {
              id: rawItem.id,
              url: rawItem.url,
              post_url: rawItem.url,
              title: rawItem.title || "Fetching title...",
              description: detail.rawText || detail.rawHtml || "",
              price: rawItem.price || "",
              location: rawItem.location || "",
              images: detail.images || [],
              attributes: detail.attributes || [],
              post_time_iso_scraped: detail.extractedPostTime,
              post_time_text_scraped: detail.extractedPostTimeText,
              updated_time_text_scraped: detail.extractedUpdatedTimeText,
              available_date_hint_scraped: detail.extractedAvailableDateText,
              jsonDataFromDetail: detail.jsonData,
              scrapedSuccessfully: true,
              feedIdForProcessing: feedId,
              userIdForProcessing: userId,
              sourceCityNameForProcessing: sourceRecord.city,
            };
          }
        }
        return null;
      } catch (error) {
        logger.error(
          `[FeedService] Error processing item ${rawItem.url}: ${
            (error as Error).message
          }`
        );
        return null;
      } finally {
        completedCount++;
        // Update progress periodically
        const progress =
          20 + Math.floor((completedCount / rawItems.length) * 30);
        if (
          completedCount % Math.max(1, Math.floor(rawItems.length / 10)) ===
            0 ||
          completedCount === rawItems.length
        ) {
          await prisma.feed.update({
            where: { id: feedId },
            data: {
              initialScrapeProgress: progress,
              initialScrapeMessage: `Fetched details for ${completedCount}/${rawItems.length} listings...`,
            },
          });
        }
      }
    };

    // Process all items in parallel with concurrency limit
    const results = await Promise.all(
      rawItems.map((rawItem, index) => limit(() => processItem(rawItem, index)))
    );

    // Filter out null results and add to detailedItems
    detailedItems.push(...results.filter((item) => item !== null));

    if (detailedItems.length === 0) {
      logger.info(`[FeedService] No valid items found for feed ${feedId}`);
      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.COMPLETED,
          initialScrapeProgress: 100,
          initialScrapeMessage: "No valid listings found.",
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
          lastScrapedAt: new Date(),
        },
      });
      return [];
    }

    // Process with LLM
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.PROCESSING_LISTINGS,
        initialScrapeProgress: 75,
        initialScrapeMessage: `Processing ${detailedItems.length} listings through LLM...`,
      },
    });

    const processedListings = await batchProcessListings(
      detailedItems,
      2, // reduced concurrent LLM calls to avoid API rate limits
      userId,
      feedId,
      sourceRecord.city
    );

    // Save to database (similar logic to the original scrapeAndProcessUrl function)
    if (processedListings.length > 0) {
      // Filter out non-sublease listings before saving to database
      const subleaseListings = processedListings.filter(
        (listing) => listing.isSubleaseListing === true
      );
      
      if (subleaseListings.length !== processedListings.length) {
        logger.info(
          `[FeedService] Filtered out ${processedListings.length - subleaseListings.length} non-sublease posts for feed ${feedId}. Saving ${subleaseListings.length} actual sublease listings.`
        );
      }

      if (subleaseListings.length === 0) {
        logger.info(`[FeedService] No valid sublease listings found for feed ${feedId} after filtering`);
        await prisma.feed.update({
          where: { id: feedId },
          data: {
            initialScrapeStatus: InitialScrapeStatus.COMPLETED,
            initialScrapeProgress: 100,
            initialScrapeMessage: "No valid sublease listings found after filtering.",
            initialScrapeEndedAt: new Date(),
            scrapeStatus: ScrapeStatus.IDLE,
            lastScrapedAt: new Date(),
          },
        });
        return [];
      }

      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.SAVING_LISTINGS,
          initialScrapeProgress: 90,
          initialScrapeMessage: `Saving ${subleaseListings.length} sublease listings...`,
        },
      });

      // Save ONLY sublease listings to database
      const listingsToSave = subleaseListings.map((listing) => ({
        casavaId:
          listing.casavaId ||
          `${
            feedSourceType === "facebook" || feedSourceType === "facebook-apify"
              ? "fb"
              : feedSourceType === "airbnb"
              ? "airbnb"
              : "cl"
          }-${sourceRecord.city}-${
            listing.sourceId || crypto.randomBytes(8).toString("hex")
          }`,
        sourceId:
          listing.sourceId ||
          listing.postUrl?.split("/").pop()?.replace(".html", "") ||
          crypto.randomBytes(8).toString("hex"),
        title: listing.title || "Untitled Listing",
        description: listing.description || "No description provided.",
        price: typeof listing.price === "number" ? listing.price : 0,
        availableFrom: (() => {
          const fromDate = new Date(listing.availableFrom);
          return !isNaN(fromDate.getTime()) ? fromDate : new Date();
        })(),
        availableTo: (() => {
          const toDate = new Date(listing.availableTo);
          return !isNaN(toDate.getTime())
            ? toDate
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        })(),
        rooms: typeof listing.rooms === "number" ? listing.rooms : 1,
        bathrooms:
          typeof listing.bathrooms === "number" ? listing.bathrooms : 1,
        amenities: Array.isArray(listing.amenities) ? listing.amenities : [],
        contactMethod: listing.contactMethod || "OTHER",
        addressStreet: listing.address?.street || "Not specified",
        addressCity: listing.address?.city || sourceRecord.city,
        addressState: listing.address?.state || "N/A",
        addressPostalCode:
          typeof listing.address?.postalCode === "number"
            ? listing.address.postalCode
            : 0,
        addressCountry: listing.address?.country || "USA",
        images: Array.isArray(listing.images) ? listing.images : [],
        parking: listing.parking,
        genderPreference: listing.genderPreference,
        postTime: listing.postTime
          ? new Date(listing.postTime).toISOString()
          : new Date().toISOString(),
        postUrl: listing.postUrl,
        source:
          feedSourceType === "facebook" || feedSourceType === "facebook-apify"
            ? ListingSource.facebook
            : feedSourceType === "airbnb"
            ? ListingSource.airbnb
            : feedSourceType === "rednote" || feedSourceType === "rednote-apify"
            ? ListingSource.rednote
            : ListingSource.craigslist,
        intent: listing.intent || "OFFERING",
        feedId: feedId,
        userId: userId,
      }));

      try {
        const creationResult = await prisma.listing.createMany({
          data: listingsToSave,
          skipDuplicates: true,
        });

        logger.info(
          `[FeedService] Saved ${
            creationResult.count
          } sublease listings to database for feed ${feedId} (${
            listingsToSave.length - creationResult.count
          } duplicates skipped)`
        );
      } catch (dbError) {
        logger.error(
          `[FeedService] Database error saving listings for feed ${feedId}: ${
            (dbError as Error).message
          }`,
          {
            listingsToSave: listingsToSave.map((l) => ({
              casavaId: l.casavaId,
              sourceId: l.sourceId,
              title: l.title,
            })),
            stack: (dbError as Error).stack,
          }
        );
        throw dbError;
      }

      await prisma.feed.update({
        where: { id: feedId },
        data: {
          initialScrapeStatus: InitialScrapeStatus.COMPLETED,
          initialScrapeProgress: 100,
          initialScrapeMessage: `Initial scrape completed. ${subleaseListings.length} sublease listings saved (${processedListings.length - subleaseListings.length} non-sublease posts filtered out).`,
          initialScrapeEndedAt: new Date(),
          scrapeStatus: ScrapeStatus.IDLE,
          lastScrapedAt: new Date(),
        },
      });

      return subleaseListings;
    }

    // Handle case where no listings passed the housing filter
    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.COMPLETED,
        initialScrapeProgress: 100,
        initialScrapeMessage: "Initial scrape completed. No housing listings found.",
        initialScrapeEndedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE,
        lastScrapedAt: new Date(),
      },
    });

    return [];
  } catch (error) {
    logger.error(
      `[FeedService] Error in processInitialFeedScraping for feed ${feedId}: ${
        (error as Error).message
      }`,
      { stack: (error as Error).stack }
    );

    await prisma.feed.update({
      where: { id: feedId },
      data: {
        initialScrapeStatus: InitialScrapeStatus.FAILED,
        initialScrapeMessage: `Scraping failed: ${(
          error as Error
        ).message.substring(0, 250)}`,
        initialScrapeEndedAt: new Date(),
        scrapeStatus: ScrapeStatus.IDLE,
      },
    });

    throw error;
  }
}
