import { GoogleGenAI } from "@google/genai";
import { StandardizedListing } from "../types/listing.types.js";
import logger from "../utils/logger.js";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const LLM_MODEL = "gemini-2.0-flash-lite";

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
    studentFriendly?: boolean;
    familyFriendly?: boolean;
  };
  priorities?: ("price" | "location" | "size" | "amenities" | "safety")[];
}

export interface RankedListing {
  listingId: string;
  listing: StandardizedListing;
  score: number;
  scoreBreakdown: {
    priceScore: number;
    locationScore: number;
    sizeScore: number;
    amenitiesScore: number;
    availabilityScore: number;
    riskScore: number;
  };
  matchReasons: string[];
  concerns: string[];
  biasWarnings?: string[];
}

function generateDealRankPrompt(
  userPreferences: UserPreferences,
  listings: StandardizedListing[]
): string {
  const currentDate = new Date().toISOString().split("T")[0];

  return `
**CRITICAL INSTRUCTIONS:**
You are a hyper-intelligent housing recommendation engine. Your response MUST be a single, valid JSON object with no additional text.

**USER PREFERENCES:**
${JSON.stringify(userPreferences, null, 2)}

**CURRENT DATE:** ${currentDate}

**LISTINGS TO RANK:**
${JSON.stringify(
  listings.map((listing) => ({
    id: listing.casavaId,
    title: listing.title,
    price: listing.price,
    rooms: listing.rooms,
    bathrooms: listing.bathrooms,
    address: listing.address,
    availableFrom: listing.availableFrom,
    availableTo: listing.availableTo,
    amenities: listing.amenities,
    description: listing.description,
    postTime: listing.postTime,
    source: listing.source,
    images: listing.images?.length || 0,
  })),
  null,
  2
)}

**RANKING INSTRUCTIONS:**

1. **Score each listing 0-100** based on:
   - **Price Alignment (25%)**: How well does the price fit the user's budget and market value?
   - **Location Match (25%)**: Proximity to preferred areas, commute convenience
   - **Size Suitability (20%)**: Room/bathroom count vs. user needs
   - **Amenities Match (15%)**: Alignment with preferred amenities
   - **Availability Timing (10%)**: How well move-in dates align
   - **Risk Assessment (5%)**: Red flags, scam indicators, posting quality

2. **Generate specific match reasons** for each listing
3. **Identify concerns or red flags** for each listing
4. **Add bias warnings** when appropriate (e.g., "Don't rush due to urgency bias")

5. **Prioritization Rules**:
   - If user specified priorities, weight those categories higher
   - Heavily penalize listings outside budget constraints
   - Consider commute preferences if specified
   - Factor in lifestyle preferences

**RESPONSE FORMAT:**
{
  "rankings": [
    {
      "listingId": "casava-id",
      "score": 85,
      "scoreBreakdown": {
        "priceScore": 90,
        "locationScore": 85,
        "sizeScore": 80,
        "amenitiesScore": 75,
        "availabilityScore": 95,
        "riskScore": 90
      },
      "matchReasons": [
        "Perfect price point at $1650, well under your $1800 budget",
        "2BR/1BA matches your space requirements exactly",
        "Available August 1st aligns with your move-in date"
      ],
      "concerns": [
        "No parking mentioned, may be street parking only",
        "Posted recently, competition likely high"
      ],
      "biasWarnings": [
        "Don't let 'move-in ready' language create urgency - take time to inspect"
      ]
    }
  ],
  "summary": {
    "totalListings": 5,
    "topScore": 85,
    "averageScore": 72,
    "marketInsights": [
      "Prices in this area are 15% above your ideal budget",
      "Most available units are studios or 1BR - 2BR options limited"
    ]
  }
}

**IMPORTANT:**
- Only rank listings that reasonably match user criteria
- Be honest about red flags and concerns
- Provide actionable insights in match reasons
- Include bias warnings for cognitive traps
- Ensure scores reflect realistic market conditions
`;
}

export async function rankListingsForUser(
  userPreferences: UserPreferences,
  listings: StandardizedListing[]
): Promise<{
  rankings: RankedListing[];
  summary: {
    totalListings: number;
    topScore: number;
    averageScore: number;
    marketInsights: string[];
  };
}> {
  if (listings.length === 0) {
    return {
      rankings: [],
      summary: {
        totalListings: 0,
        topScore: 0,
        averageScore: 0,
        marketInsights: ["No listings available to rank"],
      },
    };
  }

  logger.info(
    `[RankingService] Starting DealRank for ${listings.length} listings with user preferences`
  );

  const prompt = generateDealRankPrompt(userPreferences, listings);

  try {
    const response = await ai.models.generateContent({
      model: LLM_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const responseText =
      response.candidates?.[0]?.content?.parts?.[0]?.text || "";

    if (!responseText) {
      throw new Error("No response from LLM API for ranking");
    }

    const parsedResponse = JSON.parse(responseText);

    // Map the response back to include full listing objects
    const rankedListings: RankedListing[] = parsedResponse.rankings
      .map((ranking: any) => {
        const listing = listings.find((l) => l.casavaId === ranking.listingId);
        if (!listing) {
          logger.warn(
            `[RankingService] Could not find listing with ID ${ranking.listingId}`
          );
          return null;
        }

        return {
          listingId: ranking.listingId,
          listing,
          score: ranking.score,
          scoreBreakdown: ranking.scoreBreakdown,
          matchReasons: ranking.matchReasons,
          concerns: ranking.concerns,
          biasWarnings: ranking.biasWarnings || [],
        };
      })
      .filter(Boolean);

    logger.info(
      `[RankingService] Successfully ranked ${rankedListings.length} listings`
    );

    return {
      rankings: rankedListings,
      summary: parsedResponse.summary,
    };
  } catch (error) {
    logger.error("[RankingService] Failed to rank listings:", error);
    throw new Error(
      `Failed to rank listings: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

export async function getTopListings(
  userPreferences: UserPreferences,
  listings: StandardizedListing[],
  limit: number = 5
): Promise<RankedListing[]> {
  const rankingResult = await rankListingsForUser(userPreferences, listings);
  return rankingResult.rankings
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Export as service object
export const rankingService = {
  rankListingsForUser,
  getTopListings,
};
