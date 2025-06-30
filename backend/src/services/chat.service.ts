import { GoogleGenAI } from "@google/genai";
import { EmbeddingService } from "./embedding.service.js";
import { prisma } from "../utils/prisma.js";
import logger from "../utils/logger.js";
import {
  StandardizedListing,
  ContactMethod,
  ListingIntent,
  ListingSource,
} from "../types/listing.types.js";

export interface UserPreferences {
  budget: {
    min: number;
    max: number;
  };
  bedrooms: number;
  bathrooms: number;
  city: string;
  lifestyle?: string[];
  priorities?: string[];
  move_in_date?: string;
  duration?: string;
  additional_requirements?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  listings?: StandardizedListing[];
}

export interface ChatResponse {
  message: string;
  listings: StandardizedListing[];
  suggestedQuestions?: string[];
}

export class ChatService {
  private ai: GoogleGenAI;
  private embeddingService: EmbeddingService;
  private conversationHistory: Map<string, ChatMessage[]> = new Map();

  constructor() {
    this.ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY!,
    });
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
   * Process a chat message and return AI response with relevant listings
   */
  async processMessage(
    sessionId: string,
    userMessage: string,
    preferences: UserPreferences
  ): Promise<ChatResponse> {
    try {
      logger.info(`[ChatService] Processing message for session ${sessionId}`);

      // Get conversation history
      let history = this.conversationHistory.get(sessionId) || [];

      // Add user message to history
      const userChatMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: userMessage,
        timestamp: new Date(),
      };
      history.push(userChatMessage);

      // Build search query from user message and preferences
      const searchQuery = this.buildSearchQuery(userMessage, preferences);

      // Map display city name to embedding city name
      const embeddingCity = this.mapCityForEmbedding(preferences.city);

      // Get similar listings using embeddings
      const searchResults = await this.embeddingService.searchSimilarListings(
        searchQuery,
        [embeddingCity],
        6
      );

      // Fetch full listing details
      const listings = await this.fetchListingDetails(
        searchResults.map((r) => r.listing_id)
      );

      // Filter listings based on preferences
      const filteredListings = this.filterListings(listings, preferences);

      // Generate AI response
      const aiResponse = await this.generateAIResponse(
        userMessage,
        preferences,
        filteredListings,
        history
      );

      // Create assistant message
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: aiResponse.message,
        timestamp: new Date(),
        listings: filteredListings,
      };
      history.push(assistantMessage);

      // Update conversation history (keep last 20 messages)
      this.conversationHistory.set(sessionId, history.slice(-20));

      return {
        message: aiResponse.message,
        listings: filteredListings.slice(0, 3), // Return top 3 for in-chat display
        suggestedQuestions: aiResponse.suggestedQuestions,
      };
    } catch (error) {
      logger.error("[ChatService] Failed to process message:", error);
      throw new Error(
        `Failed to process chat message: ${(error as Error).message}`
      );
    }
  }

  /**
   * Build search query combining user message and preferences
   */
  private buildSearchQuery(
    userMessage: string,
    preferences: UserPreferences
  ): string {
    const parts = [
      userMessage,
      `${preferences.bedrooms} bedroom`,
      `${preferences.bathrooms} bathroom`,
      `$${preferences.budget.min} to $${preferences.budget.max}`,
      preferences.city,
    ];

    if (preferences.lifestyle?.length) {
      parts.push(preferences.lifestyle.join(" "));
    }

    if (preferences.priorities?.length) {
      parts.push(preferences.priorities.join(" "));
    }

    if (preferences.additional_requirements) {
      parts.push(preferences.additional_requirements);
    }

    return parts.join(" ");
  }

  /**
   * Fetch full listing details from database
   */
  private async fetchListingDetails(
    listingIds: string[]
  ): Promise<StandardizedListing[]> {
    if (listingIds.length === 0) return [];

    try {
      const listings = await prisma.listing.findMany({
        where: {
          casavaId: {
            in: listingIds,
          },
        },
      });

      return listings.map((listing) => ({
        casavaId: listing.casavaId,
        title: listing.title,
        description: listing.description,
        price: String(listing.price),
        rooms: listing.rooms,
        bathrooms: listing.bathrooms,
        address: {
          street: listing.addressStreet,
          city: listing.addressCity,
          state: listing.addressState,
          postalCode: listing.addressPostalCode,
          country: listing.addressCountry,
        },
        amenities: listing.amenities || [],
        images: listing.images || [],
        availableFrom: listing.availableFrom,
        availableTo: listing.availableTo,
        contact: {
          phone: "",
          email: "",
        },
        url: listing.postUrl,
        source: listing.source as ListingSource,
        feedId: listing.feedId,
        parking: listing.parking,
        genderPreference: listing.genderPreference,
        sourceId: listing.sourceId,
        contactMethod: listing.contactMethod as ContactMethod,
        postTime: listing.postTime,
        postUrl: listing.postUrl,
        intent: listing.intent as ListingIntent,
        isSubleaseListing: listing.isSubleaseListing,
        dateAdded: listing.createdAt,
        lastUpdated: listing.updatedAt,
      }));
    } catch (error) {
      logger.error("[ChatService] Failed to fetch listing details:", error);
      return [];
    }
  }

  /**
   * Filter listings based on user preferences
   */
  private filterListings(
    listings: StandardizedListing[],
    preferences: UserPreferences
  ): StandardizedListing[] {
    return listings.filter((listing) => {
      // Price filter
      const priceNum = parseFloat(listing.price);
      if (
        isNaN(priceNum) ||
        priceNum < preferences.budget.min ||
        priceNum > preferences.budget.max
      ) {
        return false;
      }

      // Bedroom filter (allow exact match or higher)
      if (listing.rooms < preferences.bedrooms) {
        return false;
      }

      // Bathroom filter (allow exact match or higher)
      if (listing.bathrooms < preferences.bathrooms) {
        return false;
      }

      return true;
    });
  }

  /**
   * Generate AI response using Gemini
   */
  private async generateAIResponse(
    userMessage: string,
    preferences: UserPreferences,
    listings: StandardizedListing[],
    conversationHistory: ChatMessage[]
  ): Promise<{ message: string; suggestedQuestions: string[] }> {
    try {
      const systemPrompt = `You are CASAVA, an AI assistant specializing in helping users find the perfect sublet. You are knowledgeable, helpful, and conversational.

User Preferences:
- Budget: $${preferences.budget.min} - $${preferences.budget.max}
- Bedrooms: ${preferences.bedrooms}
- Bathrooms: ${preferences.bathrooms}
- City: ${preferences.city}
- Lifestyle: ${preferences.lifestyle?.join(", ") || "Not specified"}
- Priorities: ${preferences.priorities?.join(", ") || "Not specified"}
- Move-in Date: ${preferences.move_in_date || "Not specified"}
- Duration: ${preferences.duration || "Not specified"}
- Additional Requirements: ${preferences.additional_requirements || "None"}

Found ${listings.length} relevant listings that match their criteria.

Instructions:
1. Be conversational and helpful
2. Reference specific listings when relevant (use listing titles)
3. Highlight how listings meet their specific needs
4. Point out any trade-offs or considerations
5. Keep responses concise but informative
6. If no listings match perfectly, explain why and suggest alternatives
7. Be encouraging and positive
8. Ask follow-up questions to better understand their needs

Conversation Context:
${conversationHistory
  .slice(-6)
  .map((msg) => `${msg.role}: ${msg.content}`)
  .join("\n")}`;

      const listingContext =
        listings.length > 0
          ? `\n\nAvailable Listings:\n${listings
              .map(
                (listing, idx) =>
                  `${idx + 1}. ${listing.title} - $${listing.price}/month, ${
                    listing.rooms
                  }BR/${listing.bathrooms}BA in ${
                    listing.address.city
                  }. ${listing.description.substring(0, 150)}...`
              )
              .join("\n")}`
          : "\n\nNo listings currently match the exact criteria.";

      const userPrompt = `User message: "${userMessage}"${listingContext}

Please provide a helpful response about the listings and ask relevant follow-up questions.`;

      const result = await this.ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: systemPrompt + "\n\n" + userPrompt,
      });

      const response =
        result.candidates?.[0]?.content?.parts?.[0]?.text ||
        "Sorry, I had trouble generating a response.";

      // Generate suggested questions
      const suggestedQuestions = this.generateSuggestedQuestions(
        userMessage,
        listings,
        preferences
      );

      return {
        message: response,
        suggestedQuestions,
      };
    } catch (error) {
      logger.error("[ChatService] Failed to generate AI response:", error);
      return {
        message:
          "I'm sorry, I'm having trouble processing your request right now. Please try again in a moment.",
        suggestedQuestions: [
          "Show me listings under $1000",
          "What's available near downtown?",
          "Tell me about parking options",
        ],
      };
    }
  }

  /**
   * Generate suggested follow-up questions
   */
  private generateSuggestedQuestions(
    userMessage: string,
    listings: StandardizedListing[],
    preferences: UserPreferences
  ): string[] {
    const questions = [];

    if (listings.length > 0) {
      questions.push("Tell me more about the first listing");
      questions.push("What are the transportation options?");
      questions.push("Are pets allowed in any of these?");
    } else {
      questions.push(`Show me listings under $${preferences.budget.max}`);
      questions.push("What's available in nearby areas?");
      questions.push("Can you be more flexible with the requirements?");
    }

    questions.push("What amenities are most important to you?");
    questions.push("How close to public transport do you need to be?");

    return questions.slice(0, 3); // Return top 3 suggestions
  }

  /**
   * Clear conversation history for a session
   */
  clearConversation(sessionId: string): void {
    this.conversationHistory.delete(sessionId);
    logger.info(
      `[ChatService] Cleared conversation history for session ${sessionId}`
    );
  }

  /**
   * Get conversation history for a session
   */
  getConversationHistory(sessionId: string): ChatMessage[] {
    return this.conversationHistory.get(sessionId) || [];
  }
}

// Create singleton instance
export const chatService = new ChatService();
