/*
 * Fetch service.
 * Handles data fetching from external sources.
 * Currently scrapes Craigslist listings.
 *
 * Functions:
 * - scrapeCraigslist: Fetch Craigslist listings
 * - scrapeFacebook: Fetch Facebook listings
 */

import dotenv from "dotenv";
import { CraigslistPost, FacebookPost } from "../types/listing.types";
import { scrapeFacebookWithApify } from "./scraping/facebook/apifyScraper";
import puppeteer from "puppeteer";
// Using crypto module for generating UUIDs instead of external dependency
import { randomUUID } from "crypto";
import logger from "../utils/logger";

dotenv.config();
const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN || "";

interface ApifyCraigslistOptions {
  location: string;
  maxListings?: number;
}

interface ApifyFacebookOptions {
  groupId: string;
  maxPosts?: number;
}

export const fetchService = {
  /**
   * Scrapes Craigslist listings
   */
  async scrapeCraigslist({
    location,
    maxListings,
  }: ApifyCraigslistOptions): Promise<CraigslistPost[]> {
    logger.info(
      `Starting Craigslist scraping for location: ${location}, maxListings: ${maxListings}`
    );
    try {
      // ... existing Craigslist logic ...
      logger.info("Craigslist scraping completed successfully");
      return [];
    } catch (error) {
      logger.error("Error scraping Craigslist:", error);
      throw error;
    }
  },

  async scrapeFacebook({
    groupId,
    maxPosts = 50,
  }: ApifyFacebookOptions): Promise<FacebookPost[]> {
    logger.info(
      `Starting Facebook scraping for group: ${groupId}, maxPosts: ${maxPosts}`
    );
    try {
      if (!groupId) {
        logger.error("groupId is required for Facebook scraping");
        throw new Error("groupId is required for Facebook scraping");
      }

      logger.info("Calling Apify Facebook scraper...");
      const rawPosts = await scrapeFacebookWithApify({ groupId, maxPosts });
      logger.info(
        `Successfully retrieved ${rawPosts.length} raw posts from Facebook`
      );

      // Map rawPosts to FacebookPost[] as defined in listing.types.ts
      const mappedPosts = rawPosts.map((item: any) => ({
        facebookUrl: item.permalink_url || item.url || "",
        id: item.id,
        feedbackId: item.feedbackId || "",
        user: {
          id: item.from?.id || item.user?.id || "",
          name: item.from?.name || item.user?.name || "",
          profileUrl: item.from?.profileUrl || item.user?.profileUrl,
          profilePic: item.from?.profilePic || item.user?.profilePic,
        },
        date: item.created_time || item.date || "",
        url: item.permalink_url || item.url || "",
        text: item.message || item.text || "",
        attachments: item.attachments || [],
        likesCount: item.likesCount || 0,
        commentsCount: item.commentsCount || 0,
      }));

      logger.info(`Successfully mapped ${mappedPosts.length} Facebook posts`);
      return mappedPosts;
    } catch (error) {
      logger.error("Error scraping Facebook:", error);
      throw error;
    }
  },
};
