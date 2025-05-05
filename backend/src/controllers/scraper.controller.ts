import { Request, Response, NextFunction, RequestHandler } from "express";
import { scrapeFacebook } from "../services/scraping/facebook/puppeteerScraper";
import { fetchService } from "../services/scrape.service";
import logger from "../utils/logger";
import { scrapeCraigslist } from "../services/scraping/craigslist/puppeteerScraper2";
import { ListingIntent, ListingSource } from "@prisma/client";
import { prisma } from "../utils/prisma";
import { processListingWithOllama } from "../services/ollama.service";

export const scraperController = {
  /**
   * Scrapes Craigslist posts with puppeteer?
   */
  getAndSaveCraigslistListings: async (req: Request, res: Response) => {
    try {
      const { location = "seattle", maxListings = 10 } = req.query;
      
      logger.info(`Starting Craigslist scrape for ${location} with max ${maxListings} listings`);
      
      // Scrape listings
      const listings = await scrapeCraigslist({
        location: location as string,
        maxListings: Number(maxListings)
      });
      
      logger.info(`Successfully scraped ${listings.length} listings`);
      
      // Process listings with Ollama and save to database
      const savedListings = [];
      let newCount = 0;
      
      for (const listing of listings) {
        try {
          // Check if listing already exists
          const existingListing = await prisma.listing.findFirst({
            where: { 
              OR: [
                { post_url: listing.post_url },
                { external_id: listing.external_id }
              ]
            }
          });
          
          if (!existingListing) {
            // Process with Ollama first
            logger.info(`Processing listing with Ollama: ${listing.id || listing.external_id}`);
            
            // IMPORTANT: Add detailed logging to track Ollama processing
            console.log("===== ORIGINAL LISTING =====");
            console.log(JSON.stringify(listing, null, 2));
            console.log("===== ORIGINAL LISTING END =====");
            
            // Process listing with Ollama
            let standardizedListing;
            try {
              standardizedListing = await processListingWithOllama(listing);
              
              console.log("===== STANDARDIZED LISTING =====");
              console.log(JSON.stringify(standardizedListing, null, 2));
              console.log("===== STANDARDIZED LISTING END =====");
            } catch (ollamaError) {
              logger.error(`Error processing with Ollama: ${ollamaError}`);
              console.error("Ollama Error:", ollamaError);
              // Continue with original listing
              standardizedListing = null;
            }
            
            // Create the new listing, using standardized data where available
            const newListing = await prisma.listing.create({
              data: {
                price: standardizedListing?.price?.toString() || listing.price.toString(),
                property_type: listing.property_type,
                bedrooms: standardizedListing?.rooms || listing.bedrooms,
                bathrooms: standardizedListing?.bathrooms || listing.bathrooms,
                location: standardizedListing?.location || listing.location,
                available_from: standardizedListing?.availableFrom || listing.available_from,
                available_until: standardizedListing?.availableTo || listing.available_until,
                post_time: listing.post_time,
                post_url: listing.post_url,
                image_url: Array.isArray(listing.image_url) ? listing.image_url : [listing.image_url].filter(Boolean),
                description: standardizedListing?.description || listing.description || "",
                source: ListingSource.craigslist,
                intent: ListingIntent.OFFERING,
                title: standardizedListing?.title || listing.title,
                external_id: listing.external_id,
                // Add any additional fields from standardized listing
                utilities_included: standardizedListing?.utilities || false
              }
            });
            
            savedListings.push(newListing);
            newCount++;
          }
        } catch (err) {
          logger.error(`Error saving listing: ${err}`);
          console.error("Save Error:", err);
        }
      }
      
      logger.info(`Saved ${newCount} new listings`);
      
      // Return success
      res.json({
        success: true,
        scraped: listings.length,
        saved: newCount,
        listings: savedListings
      });
    } catch (error) {
      logger.error(`Error in Craigslist scraper: ${error}`);
      res.status(500).json({
        success: false,
        error: "Failed to scrape and save listings"
      });
    }
  },

  /**
   * Scrapes Facebook group listings with puppeteer
   */
  facebookScraperWithPuppeteer: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const { groupUrl } = req.query;

      if (!groupUrl || typeof groupUrl !== "string") {
        return res.status(400).json({
          error:
            'Please provide a valid Facebook group URL in the query parameter "groupUrl"',
        });
      }

      logger.info(`Testing Facebook scraper with URL: ${groupUrl}`);
      const listings = await scrapeFacebook(groupUrl);

      res.json({
        success: true,
        count: listings.length,
        data: listings,
      });
    } catch (error) {
      logger.error("Error in Facebook scraper test:", error);
      next(error);
    }
  }) as RequestHandler,

  /**
   * Scrapes Facebook group listings using Apify
   */
  facebookScraperWithApify: (async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const { groupId, maxPosts } = req.query;

      if (!groupId || typeof groupId !== "string") {
        return res.status(400).json({
          error:
            'Please provide a valid Facebook group ID in the query parameter "groupId"',
        });
      }

      const maxPostsNum = maxPosts ? parseInt(maxPosts as string) : 50;

      logger.info(`Testing Apify Facebook scraper for group: ${groupId}`);
      const listings = await fetchService.scrapeFacebook({
        groupId,
        maxPosts: maxPostsNum,
      });

      res.json({
        success: true,
        count: listings.length,
        data: listings,
      });
    } catch (error) {
      logger.error("Error in Apify Facebook scraper test:", error);
      next(error);
    }
  }) as RequestHandler,
};
