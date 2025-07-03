import { useState } from "react";

const API_BASE_URL = "http://localhost:3001/api";

export interface UserPreferences {
  location?: string;
  maxPrice?: number;
  minRooms?: number;
  maxRooms?: number;
  minBathrooms?: number;
  moveInDate?: string; // YYYY-MM-DD format
  preferredAmenities?: string[];
  dealBreakers?: string[];
  commutePreferences?: {
    destination?: string;
    maxCommuteTime?: number;
    transportMode?: "walking" | "driving" | "transit";
  };
  lifestylePreferences?: {
    petFriendly?: boolean;
    quietEnvironment?: boolean;
    nightlife?: boolean;
    familyFriendly?: boolean;
  };
  priorities?: string[]; // e.g., ["price", "location", "amenities"]
  dealBreakerThreshold?: number; // 1-10 scale
}

export interface RankedListing {
  casavaId: string;
  score: number;
  reasoning: string;
  dealBreakers: string[];
  highlights: string[];
}

export interface RankingSummary {
  totalListings: number;
  topScore: number;
  averageScore: number;
  marketInsights: string[];
}

export interface RankingResponse {
  rankings: RankedListing[];
  summary: RankingSummary;
}

export interface RecommendationResponse {
  recommendations: RankedListing[];
  message: string;
}

export const useRanking = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rankListings = async (
    preferences: UserPreferences,
    feedId?: string,
    limit: number = 10
  ): Promise<RankingResponse | null> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/listings/rank`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          preferences,
          feedId,
          limit,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to rank listings";
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const getRecommendations = async (
    simplePreferences: {
      maxPrice?: number;
      minRooms?: number;
      location?: string;
      moveInDate?: string;
    },
    limit: number = 5
  ): Promise<RecommendationResponse | null> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/listings/recommendations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          ...simplePreferences,
          limit,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get recommendations";
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    rankListings,
    getRecommendations,
    isLoading,
    error,
    clearError: () => setError(null),
  };
};
