import { UserPreferences } from "@/components/assistant/PreferencesModal";
import { Listing } from "@/types";
import { backendFetch } from "./backend-fetch";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
export const API_BASE = IS_DEV ? "/api/backend" : PROD_API_URL;

interface DatabasePreferences {
  budgetMin: number;
  budgetMax: number;
  bedrooms: number;
  bathrooms: number;
  lifestyle: string[];
  priorities: string[];
  moveInDate: string;
  duration: string;
  city: string;
}

export interface AssistantResults {
  topListings: Listing[];
  otherMatches: Listing[];
  searchMetadata: {
    totalFound: number;
    searchQuery: string;
    appliedFilters: unknown;
  };
}

export interface SearchResults {
  listings: Listing[];
  total: number;
}

export class AssistantAPI {
  private static async makeRequest(
    endpoint: string,
    options: RequestInit = {}
  ) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
      credentials: "include", // Always include cookies for authentication
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.error || `HTTP ${response.status}: ${response.statusText}`
      );
    }

    return response.json();
  }

  static async getPersonalizedResults(
    preferences: UserPreferences,
    userInput?: string
  ): Promise<AssistantResults> {
    console.log("Sending assistant API request:", {
      preferences,
      userInput,
    });

    const response = await this.makeRequest("/assistant/results", {
      method: "POST",
      body: JSON.stringify({
        preferences,
        userInput,
      }),
    });

    return response.data;
  }

  static async searchListings(
    query: string,
    city: string,
    limit: number = 10
  ): Promise<SearchResults> {
    const response = await this.makeRequest("/assistant/search", {
      method: "POST",
      body: JSON.stringify({
        query,
        city,
        limit,
      }),
    });

    return {
      listings: response.data as Listing[],
      total: response.data.length,
    };
  }

  static async getUserPreferences(): Promise<DatabasePreferences | null> {
    try {
      const response = await backendFetch("/assistant/preferences", {
        method: "GET",
      });
      const data = await response.json();
      return data.preferences;
    } catch (error) {
      console.error("Error fetching user preferences:", error);
      return null;
    }
  }

  static async saveUserPreferences(preferences: UserPreferences) {
    const response = await backendFetch("/assistant/preferences", {
      method: "POST",
      body: JSON.stringify(preferences),
    });
    return response.json();
  }
}
