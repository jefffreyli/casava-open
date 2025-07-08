import { Listing, User } from "@prisma/client";
import logger from "../utils/logger.js";
import { prisma } from "../lib/prisma.js";

// NOTE: This service is temporarily disabled because the savedListings relation
// was removed from the User model. It needs to be reimplemented with a separate
// SavedListing model or a junction table.

export class SavedListingsService {
  async toggleSave(userId: string, listingId: string): Promise<boolean> {
    logger.warn("[SavedListings] Service temporarily disabled - savedListings relation removed");
    return false;
  }

  async isListingSaved(userId: string, listingId: string): Promise<boolean> {
    logger.warn("[SavedListings] Service temporarily disabled - savedListings relation removed");
    return false;
  }

  async getSavedListings(userId: string): Promise<Listing[]> {
    logger.warn("[SavedListings] Service temporarily disabled - savedListings relation removed");
    return [];
  }

  async getSavedListingIds(userId: string): Promise<string[]> {
    logger.warn("[SavedListings] Service temporarily disabled - savedListings relation removed");
    return [];
  }

  async getSavedListingsByUserId(userId: string): Promise<any[]> {
    logger.warn("[SavedListings] Service temporarily disabled - savedListings relation removed");
    return [];
  }

  async cleanupUserSavedListings(userId: string): Promise<void> {
    logger.warn("[SavedListings] Service temporarily disabled - savedListings relation removed");
  }
}

export const savedListingsService = new SavedListingsService();