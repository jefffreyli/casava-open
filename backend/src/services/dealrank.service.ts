// backend/src/services/dealrank.service.ts
import { StandardizedListing } from "../types/listing.types.js";
import { UserPreferences, rankListingsForUser, getTopListings, RankedListing } from "./ranking.service.js";
import logger from "../utils/logger.js";

// Helper function to extract numeric price from string prices like "$1200/month"
function extractPriceNumber(price: string): number {
  if (typeof price === 'number') return price;
  if (price === 'N/A' || !price) return 0;
  const numericPrice = parseFloat(price.replace(/[^0-9.]/g, ''));
  return isNaN(numericPrice) ? 0 : numericPrice;
}

// Filter values interface that matches frontend filters
export interface FilterValues {
  priceRange?: {
    min?: number;
    max?: number;
  };
  bedrooms?: {
    min?: number;
    max?: number;
  };
  bathrooms?: {
    min?: number;
    max?: number;
  };
  location?: string;
  moveInDate?: string;
  amenities?: string[];
  sortBy?: "price" | "date" | "rooms" | "relevance" | "dealrank";
  sortOrder?: "asc" | "desc";
}

/**
 * Converts filter values from the frontend into user preferences for ranking
 */
function convertFiltersToPreferences(filters: FilterValues): UserPreferences {
  const preferences: UserPreferences = {};

  // Price preferences
  if (filters.priceRange?.max) {
    preferences.maxPrice = filters.priceRange.max;
  }

  // Room preferences
  if (filters.bedrooms?.min) {
    preferences.minRooms = filters.bedrooms.min;
  }
  if (filters.bedrooms?.max) {
    preferences.maxRooms = filters.bedrooms.max;
  }

  // Bathroom preferences
  if (filters.bathrooms?.min) {
    preferences.minBathrooms = filters.bathrooms.min;
  }

  // Location preferences
  if (filters.location) {
    preferences.location = filters.location;
  }

  // Move-in date
  if (filters.moveInDate) {
    preferences.moveInDate = filters.moveInDate;
  }

  // Amenities
  if (filters.amenities && filters.amenities.length > 0) {
    preferences.preferredAmenities = filters.amenities;
  }

  // Set default priorities based on what the user is filtering for
  const priorities: ("price" | "location" | "size" | "amenities" | "safety")[] = [];
  if (filters.priceRange?.max) priorities.push("price");
  if (filters.location) priorities.push("location");
  if (filters.bedrooms || filters.bathrooms) priorities.push("size");
  if (filters.amenities && filters.amenities.length > 0) priorities.push("amenities");
  
  // Always include safety as a priority
  priorities.push("safety");
  
  if (priorities.length > 0) {
    preferences.priorities = priorities;
  }

  return preferences;
}

/**
 * Main DealRank function that ranks listings based on user filters/preferences
 * and returns them sorted by deal score
 */
export async function rankListings(
  listings: StandardizedListing[],
  userPreferences: FilterValues
): Promise<StandardizedListing[]> {
  if (listings.length === 0) {
    logger.info("[DealRankService] No listings to rank");
    return [];
  }

  logger.info(
    `[DealRankService] Ranking ${listings.length} listings with preferences: ${JSON.stringify(userPreferences)}`
  );

  try {
    // Convert frontend filters to ranking service preferences
    const rankingPreferences = convertFiltersToPreferences(userPreferences);

    // Get ranked listings from the ranking service
    const rankingResult = await rankListingsForUser(rankingPreferences, listings);

    // Add the dealScore to each listing and sort by score
    const rankedListings = rankingResult.rankings
      .sort((a, b) => b.score - a.score)
      .map((rankedListing) => ({
        ...rankedListing.listing,
        dealScore: rankedListing.score,
        dealScoreBreakdown: rankedListing.scoreBreakdown,
        dealMatchReasons: rankedListing.matchReasons,
        dealConcerns: rankedListing.concerns,
        dealBiasWarnings: rankedListing.biasWarnings,
      }));

    logger.info(
      `[DealRankService] Successfully ranked ${rankedListings.length} listings. Top score: ${rankedListings[0]?.dealScore || 0}`
    );

    return rankedListings;
  } catch (error) {
    logger.error(
      `[DealRankService] Error ranking listings: ${(error as Error).message}`,
      { stack: (error as Error).stack }
    );
    
    // Fallback: return original listings with basic scoring
    logger.info("[DealRankService] Falling back to basic price-based scoring");
    return applyBasicScoring(listings, userPreferences);
  }
}

/**
 * Fallback ranking function that applies basic scoring when the AI ranking fails
 */
function applyBasicScoring(
  listings: StandardizedListing[],
  userPreferences: FilterValues
): StandardizedListing[] {
  return listings
    .map((listing) => {
      let score = 50; // Base score

      // Price scoring (40% weight)
      if (userPreferences.priceRange?.max) {
        const listingPrice = extractPriceNumber(listing.price);
        if (listingPrice > 0) {
          const priceRatio = listingPrice / userPreferences.priceRange.max;
          if (priceRatio <= 0.8) score += 20; // Great deal
          else if (priceRatio <= 1.0) score += 10; // Within budget
          else score -= 15; // Over budget
        }
      }

      // Room scoring (30% weight)
      if (userPreferences.bedrooms?.min && typeof listing.rooms === 'number') {
        if (listing.rooms >= userPreferences.bedrooms.min) score += 15;
        else score -= 10;
      }

      // Bathroom scoring (20% weight)
      if (userPreferences.bathrooms?.min && typeof listing.bathrooms === 'number') {
        if (listing.bathrooms >= userPreferences.bathrooms.min) score += 10;
        else score -= 5;
      }

      // Amenities scoring (10% weight)
      if (userPreferences.amenities && userPreferences.amenities.length > 0) {
        const matchingAmenities = userPreferences.amenities.filter(amenity =>
          listing.amenities?.some(listingAmenity =>
            listingAmenity.toLowerCase().includes(amenity.toLowerCase())
          )
        );
        score += (matchingAmenities.length / userPreferences.amenities.length) * 5;
      }

      // Ensure score is within bounds
      score = Math.max(0, Math.min(100, score));

      return {
        ...listing,
        dealScore: score,
        dealScoreBreakdown: {
          priceScore: 0,
          locationScore: 0,
          sizeScore: 0,
          amenitiesScore: 0,
          availabilityScore: 0,
          riskScore: 0,
        },
        dealMatchReasons: [`Basic scoring applied: ${score.toFixed(1)}/100`],
        dealConcerns: [],
        dealBiasWarnings: [],
      };
    })
    .sort((a, b) => (b.dealScore || 0) - (a.dealScore || 0));
}

/**
 * Get top N listings based on deal score
 */
export async function getTopRankedListings(
  listings: StandardizedListing[],
  userPreferences: FilterValues,
  limit: number = 10
): Promise<StandardizedListing[]> {
  const rankedListings = await rankListings(listings, userPreferences);
  return rankedListings.slice(0, limit);
}

/**
 * Get insights about the market and user's preferences
 */
export async function getMarketInsights(
  listings: StandardizedListing[],
  userPreferences: FilterValues
): Promise<{
  totalListings: number;
  avgPrice: number;
  priceRange: { min: number; max: number };
  avgScore: number;
  topScore: number;
  recommendations: string[];
}> {
  const rankedListings = await rankListings(listings, userPreferences);
  
  const prices = rankedListings
    .map((l) => extractPriceNumber(l.price))
    .filter((p) => p > 0);
  
  const scores = rankedListings.map((l) => l.dealScore || 0);
  
  const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
  const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const topScore = scores.length > 0 ? Math.max(...scores) : 0;
  
  const recommendations: string[] = [];
  
  // Generate basic recommendations
  if (userPreferences.priceRange?.max && avgPrice > userPreferences.priceRange.max) {
    recommendations.push(`Average prices (${avgPrice.toFixed(0)}) are above your budget. Consider expanding your search area.`);
  }
  
  if (topScore < 70) {
    recommendations.push("Consider adjusting your criteria to find better matches.");
  }
  
  if (rankedListings.length < 5) {
    recommendations.push("Limited options available. Consider broadening your search criteria.");
  }

  return {
    totalListings: rankedListings.length,
    avgPrice: Math.round(avgPrice),
    priceRange: {
      min: prices.length > 0 ? Math.min(...prices) : 0,
      max: prices.length > 0 ? Math.max(...prices) : 0,
    },
    avgScore: Math.round(avgScore),
    topScore: Math.round(topScore),
    recommendations,
  };
}

// Export as service object
export const dealRankService = {
  rankListings,
  getTopRankedListings,
  getMarketInsights,
};