// backend/src/sources/scraperFactory.ts
import { Source } from "@prisma/client";
import { IScraper } from "./IScraper.js";
import { CraigslistScraper } from "./craigslist/index.js";
import { FacebookScraper } from "./facebook/index.js";
import { FacebookApifyScraper } from "./facebook-apify/index.js";
// import { RednoteApifyScraper } from "./rednote-apify/index.js"; // Temporarily disabled
import { AirbnbScraper } from "./airbnb/index.js";
import { FurnishedFinderScraper } from "./furnishedfinder/index.js";

/**
 * Factory function to get the appropriate scraper instance for a given source
 * @param source The source configuration from the database
 * @returns The appropriate scraper instance
 * @throws Error if the source type is unsupported
 */
export function getScraper(source: Source): IScraper {
  switch (source.type) {
    case "craigslist":
      return new CraigslistScraper();

    case "facebook":
      return new FacebookScraper();

    case "facebook-apify":
      return new FacebookApifyScraper();

    case "rednote-apify":
      // Temporarily disabled
      // return new RednoteApifyScraper();
      throw new Error("Rednote scraper is temporarily disabled");

    case "airbnb":
      return new AirbnbScraper();

    case "furnishedfinder":
      return new FurnishedFinderScraper();

    default:
      throw new Error(`Unsupported source type: ${source.type}`);
  }
}

/**
 * Get available scraper types
 * @returns Array of supported scraper type strings
 */
export function getSupportedScraperTypes(): string[] {
  return [
    "craigslist",
    "facebook",
    "facebook-apify",
    "rednote-apify",
    "airbnb",
    "furnishedfinder",
  ];
}

/**
 * Check if a scraper type is supported
 * @param type The source type to check
 * @returns true if the type is supported, false otherwise
 */
export function isScraperTypeSupported(type: string): boolean {
  return getSupportedScraperTypes().includes(type);
}
