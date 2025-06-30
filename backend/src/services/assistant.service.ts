import { PrismaClient } from "@prisma/client";
import { EmbeddingService } from "./embedding.service.js";
import logger from "../utils/logger.js";

interface UserPreferences {
  budget: { min: number; max: number };
  bedrooms: number;
  bathrooms?: number;
  city: string;
  location?: string;
  lifestyle?: string[];
  priorities?: string[];
  moveInDate?: string;
  duration?: string;
  additionalRequirements?: string;
}

interface PersonalizedResult {
  topListings: any[];
  otherMatches: any[];
  searchMetadata: {
    totalFound: number;
    searchQuery: string;
    appliedFilters: any;
  };
}

export class AssistantService {
  private prisma: PrismaClient;
  private embeddingService: EmbeddingService;

  constructor() {
    this.prisma = new PrismaClient();
    this.embeddingService = new EmbeddingService();
  }

  /**
   * Map full display city names to short city names used in embeddings
   */
  private mapCityForEmbedding(displayName: string): string {
    // Common display name to embedding city name mappings
    const cityMappings: { [key: string]: string } = {
      "Seattle, WA, USA": "Seattle",
      "San Francisco, CA, USA": "San Francisco",
      "New York, NY, USA": "New York",
      "Los Angeles, CA, USA": "Los Angeles",
      "Portland, OR, USA": "Portland",
      "Vancouver, BC, Canada": "Vancouver",
      "Oakland, CA, USA": "Oakland",
      "Berkeley, CA, USA": "Berkeley",
    };

    // Return mapped name or extract first part before comma
    return cityMappings[displayName] || displayName.split(",")[0].trim();
  }

  /**
   * Extract numeric price from string prices like "$1200/month" or "N/A"
   */
  private extractPriceNumber(price: string | number): number {
    if (typeof price === "number") return price;
    if (price === "N/A" || !price) return 0;
    const numericPrice = parseFloat(price.replace(/[^0-9.]/g, ""));
    return isNaN(numericPrice) ? 0 : numericPrice;
  }

  async getPersonalizedResults(
    preferences: UserPreferences,
    userInput?: string,
    userId?: string
  ): Promise<PersonalizedResult> {
    try {
      // Build comprehensive search query from preferences and user input
      const searchQuery = this.buildSearchQuery(preferences, userInput);

      logger.info("Building personalized results", {
        searchQuery: searchQuery.substring(0, 200),
        city: preferences.city,
        budget: preferences.budget,
      });

      // Map display city name to embedding city name
      const embeddingCity = this.mapCityForEmbedding(preferences.city);

      // Search using embeddings
      const vectorResults = await this.embeddingService.searchSimilarListings(
        searchQuery,
        [embeddingCity],
        20 // Get more results for filtering
      );

      if (vectorResults.length === 0) {
        logger.warn("No vector search results found", {
          city: preferences.city,
        });
        return {
          topListings: [],
          otherMatches: [],
          searchMetadata: {
            totalFound: 0,
            searchQuery,
            appliedFilters: preferences,
          },
        };
      }

      // Fetch full listing details
      const listingIds = vectorResults.map((r) => r.listing_id);
      const listings = await this.prisma.listing.findMany({
        where: {
          casavaId: { in: listingIds },
        },
        include: {
          feed: true,
        },
      });

      // Create a map for easy lookup
      const listingMap = new Map(listings.map((l) => [l.casavaId, l]));

      // Filter and score listings based on preferences
      const scoredListings = vectorResults
        .map((result) => {
          const listing = listingMap.get(result.listing_id);
          if (!listing) return null;

          // Apply preference filters
          if (!this.matchesPreferences(listing, preferences)) {
            return null;
          }

          // Calculate combined score (embedding similarity + preference match)
          const preferenceScore = this.calculatePreferenceScore(
            listing,
            preferences
          );
          const combinedScore = result.score * 0.7 + preferenceScore * 0.3;

          return {
            ...listing,
            score: combinedScore,
            similarity: result.score,
            matchReasons: this.getMatchReasons(listing, preferences),
          };
        })
        .filter(Boolean)
        .sort((a: any, b: any) => b!.score - a!.score);

      // Separate top 3 from others
      const topListings = scoredListings.slice(0, 3);
      const otherMatches = scoredListings.slice(3, 10);

      // Save user search preferences if logged in
      if (userId) {
        await this.saveUserSearchPreferences(userId, preferences, searchQuery);
      }

      return {
        topListings,
        otherMatches,
        searchMetadata: {
          totalFound: scoredListings.length,
          searchQuery,
          appliedFilters: preferences,
        },
      };
    } catch (error) {
      logger.error("Error getting personalized results", error);
      throw error;
    }
  }

  async searchListings(
    query: string,
    city: string,
    limit: number = 10,
    userId?: string
  ): Promise<any[]> {
    try {
      // Map display city name to embedding city name
      const embeddingCity = this.mapCityForEmbedding(city);

      // Search using embeddings
      const vectorResults = await this.embeddingService.searchSimilarListings(
        query,
        [embeddingCity],
        limit
      );

      if (vectorResults.length === 0) {
        return [];
      }

      // Fetch full listing details
      const listingIds = vectorResults.map((r) => r.listing_id);
      const listings = await this.prisma.listing.findMany({
        where: {
          casavaId: { in: listingIds },
        },
        include: {
          feed: true,
        },
      });

      // Sort by vector similarity score
      const listingMap = new Map(listings.map((l) => [l.casavaId, l]));
      return vectorResults
        .map((result) => {
          const listing = listingMap.get(result.listing_id);
          if (!listing) return null;
          return {
            ...listing,
            score: result.score,
          };
        })
        .filter(Boolean)
        .sort((a: any, b: any) => b.score - a.score);
    } catch (error) {
      logger.error("Error searching listings", error);
      throw error;
    }
  }

  private buildSearchQuery(
    preferences: UserPreferences,
    userInput?: string
  ): string {
    const parts: string[] = [];

    // Add user input if provided
    if (userInput) {
      parts.push(userInput);
    }

    // Add location details
    if (preferences.location) {
      parts.push(`Near ${preferences.location} in ${preferences.city}`);
    } else {
      parts.push(`In ${preferences.city}`);
    }

    // Add bedroom/bathroom requirements
    if (preferences.bedrooms) {
      parts.push(
        `${preferences.bedrooms} bedroom${preferences.bedrooms > 1 ? "s" : ""}`
      );
    }
    if (preferences.bathrooms) {
      parts.push(
        `${preferences.bathrooms} bathroom${
          preferences.bathrooms > 1 ? "s" : ""
        }`
      );
    }

    // Add budget range
    parts.push(
      `Budget between $${preferences.budget.min} and $${preferences.budget.max}`
    );

    // Add lifestyle preferences
    if (preferences.lifestyle && preferences.lifestyle.length > 0) {
      parts.push(`Lifestyle: ${preferences.lifestyle.join(", ")}`);
    }

    // Add priorities
    if (preferences.priorities && preferences.priorities.length > 0) {
      parts.push(`Priorities: ${preferences.priorities.join(", ")}`);
    }

    // Add move-in date
    if (preferences.moveInDate) {
      parts.push(`Move-in date: ${preferences.moveInDate}`);
    }

    // Add duration
    if (preferences.duration) {
      parts.push(`Duration: ${preferences.duration}`);
    }

    // Add additional requirements
    if (preferences.additionalRequirements) {
      parts.push(preferences.additionalRequirements);
    }

    return parts.join(". ");
  }

  private matchesPreferences(
    listing: any,
    preferences: UserPreferences
  ): boolean {
    // Check budget - extract numeric value from price string
    const priceString = listing.price || "0";
    const price = this.extractPriceNumber(priceString);
    if (price < preferences.budget.min || price > preferences.budget.max) {
      return false;
    }

    // Check bedrooms if specified
    if (
      preferences.bedrooms !== undefined &&
      listing.rooms !== preferences.bedrooms
    ) {
      return false;
    }

    // Check bathrooms if specified
    if (
      preferences.bathrooms !== undefined &&
      listing.bathrooms !== preferences.bathrooms
    ) {
      return false;
    }

    // Check city - use addressCity from database or city field
    const listingCity = listing.addressCity || listing.city;
    const expectedCity = this.mapCityForEmbedding(preferences.city);
    if (listingCity?.toLowerCase() !== expectedCity.toLowerCase()) {
      return false;
    }

    return true;
  }

  private calculatePreferenceScore(
    listing: any,
    preferences: UserPreferences
  ): number {
    let score = 0;
    let factors = 0;

    // Price score (closer to middle of range = better)
    const priceString = listing.price || "0";
    const price = this.extractPriceNumber(priceString);
    const budgetMid = (preferences.budget.min + preferences.budget.max) / 2;
    const priceDistance = Math.abs(price - budgetMid) / budgetMid;
    score += 1 - Math.min(priceDistance, 1);
    factors++;

    // Exact bedroom match
    if (
      preferences.bedrooms !== undefined &&
      listing.rooms === preferences.bedrooms
    ) {
      score += 1;
      factors++;
    }

    // Exact bathroom match
    if (
      preferences.bathrooms !== undefined &&
      listing.bathrooms === preferences.bathrooms
    ) {
      score += 1;
      factors++;
    }

    // Lifestyle match (check description and amenities)
    if (preferences.lifestyle && preferences.lifestyle.length > 0) {
      const description = (listing.description || "").toLowerCase();
      const amenities = (listing.amenities || []).join(" ").toLowerCase();
      const content = description + " " + amenities;

      const matchedLifestyle = preferences.lifestyle.filter((style) =>
        content.includes(style.toLowerCase())
      );

      if (matchedLifestyle.length > 0) {
        score += matchedLifestyle.length / preferences.lifestyle.length;
        factors++;
      }
    }

    // Priority match
    if (preferences.priorities && preferences.priorities.length > 0) {
      const matchedPriorities = this.checkPriorityMatch(
        listing,
        preferences.priorities
      );
      if (matchedPriorities > 0) {
        score += matchedPriorities / preferences.priorities.length;
        factors++;
      }
    }

    return factors > 0 ? score / factors : 0;
  }

  private checkPriorityMatch(listing: any, priorities: string[]): number {
    let matched = 0;
    const description = (listing.description || "").toLowerCase();
    const amenities = (listing.amenities || []).map((a: string) =>
      a.toLowerCase()
    );

    for (const priority of priorities) {
      const p = priority.toLowerCase();

      // Check common priority patterns
      if (p.includes("commute") || p.includes("transit")) {
        if (
          description.includes("transit") ||
          description.includes("bus") ||
          description.includes("train") ||
          description.includes("subway")
        ) {
          matched++;
        }
      } else if (p.includes("safety") || p.includes("secure")) {
        if (
          description.includes("safe") ||
          description.includes("secure") ||
          description.includes("security")
        ) {
          matched++;
        }
      } else if (p.includes("quiet")) {
        if (description.includes("quiet") || description.includes("peaceful")) {
          matched++;
        }
      } else if (p.includes("parking")) {
        if (listing.parking || amenities.includes("parking")) {
          matched++;
        }
      } else if (p.includes("pet")) {
        if (
          description.includes("pet") ||
          amenities.some((a: string) => a.includes("pet"))
        ) {
          matched++;
        }
      }
    }

    return matched;
  }

  private getMatchReasons(
    listing: any,
    preferences: UserPreferences
  ): string[] {
    const reasons: string[] = [];

    // Price match
    const priceString = listing.price || "0";
    const price = this.extractPriceNumber(priceString);
    if (price >= preferences.budget.min && price <= preferences.budget.max) {
      reasons.push(`Within budget ($${price})`);
    }

    // Bedroom match
    if (
      preferences.bedrooms !== undefined &&
      listing.rooms === preferences.bedrooms
    ) {
      reasons.push(
        `${preferences.bedrooms} bedroom${preferences.bedrooms > 1 ? "s" : ""}`
      );
    }

    // Location match
    if (preferences.location && listing.address) {
      const address = listing.address.toLowerCase();
      const location = preferences.location.toLowerCase();
      if (address.includes(location)) {
        reasons.push(`Near ${preferences.location}`);
      }
    }

    // Lifestyle matches
    if (preferences.lifestyle && preferences.lifestyle.length > 0) {
      const description = (listing.description || "").toLowerCase();
      const matchedLifestyle = preferences.lifestyle.filter((style) =>
        description.includes(style.toLowerCase())
      );

      if (matchedLifestyle.length > 0) {
        reasons.push(`Matches lifestyle: ${matchedLifestyle.join(", ")}`);
      }
    }

    return reasons;
  }

  private async saveUserSearchPreferences(
    userId: string,
    preferences: UserPreferences,
    searchQuery: string
  ): Promise<void> {
    try {
      // This could be expanded to save search history or update user preferences
      logger.info("Saving user search preferences", {
        userId,
        city: preferences.city,
      });
    } catch (error) {
      logger.error("Error saving user search preferences", error);
      // Don't throw - this is not critical
    }
  }
}
