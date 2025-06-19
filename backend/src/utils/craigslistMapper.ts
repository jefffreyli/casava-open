import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import logger from "./logger.js";

// Derives the directory name from the current module's URL
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Defines the structure for special city-to-subdomain mappings
interface CityMapping {
  city: string;
  area?: string;
}

class CraigslistCityMapper {
  private static instance: CraigslistCityMapper;
  private domains: Set<string>;
  private cityMap: Map<string, CityMapping>;

  private constructor() {
    this.domains = new Set(
      fs
        .readFileSync(
          path.resolve(__dirname, "../../craigslistdomains.txt"),
          "utf-8"
        )
        .split("\n")
        .filter(Boolean)
    );
    logger.info(
      `[CraigslistMapper] Loaded ${this.domains.size} Craigslist domains.`
    );

    this.cityMap = new Map([
      ["new york", { city: "newyork" }],
      ["nyc", { city: "newyork" }],
      ["manhattan", { city: "newyork", area: "mnh" }],
      ["brooklyn", { city: "newyork", area: "brk" }],
      ["queens", { city: "newyork", area: "que" }],
      ["bronx", { city: "newyork", area: "brx" }],
      ["staten island", { city: "newyork", area: "stn" }],
      ["los angeles", { city: "losangeles" }],
      ["la", { city: "losangeles" }],
      ["san francisco", { city: "sfbay" }],
      ["sf", { city: "sfbay" }],
    ]);
  }

  // Ensures only one instance of the mapper exists (Singleton Pattern)
  public static getInstance(): CraigslistCityMapper {
    if (!CraigslistCityMapper.instance) {
      CraigslistCityMapper.instance = new CraigslistCityMapper();
    }
    return CraigslistCityMapper.instance;
  }

  public generateSubletUrl(destination: string): string | null {
    if (!destination || typeof destination !== "string") {
      logger.warn(
        `[CraigslistMapper] Received invalid destination input:`,
        destination
      );
      return null;
    }
    
    logger.info(
      `[CraigslistMapper] Processing destination: "${destination}"`
    );
    
    const primaryLocation = destination.split(",")[0].toLowerCase().trim();
    logger.debug(
      `[CraigslistMapper] Primary location extracted: "${primaryLocation}"`
    );
    
    if (this.cityMap.has(primaryLocation)) {
      const mapping = this.cityMap.get(primaryLocation)!;
      const url = this.buildUrl(mapping.city, mapping.area);
      logger.info(
        `[CraigslistMapper] Found special mapping for "${primaryLocation}" to city: ${mapping.city}, area: ${mapping.area || 'none'}, URL: ${url}`
      );
      return url;
    }

    // Check for a direct subdomain match using the primary location.
    if (this.domains.has(primaryLocation)) {
      const url = this.buildUrl(primaryLocation);
      logger.info(
        `[CraigslistMapper] Found direct domain match for "${primaryLocation}", URL: ${url}`
      );
      return url;
    }

    // Try to find a match by replacing spaces (e.g., "san diego" -> "sandiego")
    const noSpaceLocation = primaryLocation.replace(/\s+/g, "");
    if (this.domains.has(noSpaceLocation)) {
      const url = this.buildUrl(noSpaceLocation);
      logger.info(
        `[CraigslistMapper] Found direct domain match after removing spaces for "${noSpaceLocation}", URL: ${url}`
      );
      return url;
    }

    logger.warn(
      `[CraigslistMapper] Could not generate URL for destination: "${destination}" (processed as: "${primaryLocation}"). Available domains: ${this.domains.size}`
    );
    return null;
  }

  // Private helper to construct the final URL string
  private buildUrl(city: string, area?: string): string {
    const areaPath = area ? `${area}/` : "";
    
    // Special handling for cities that need location prefixes
    let locationPrefix = "";
    if (city === "seattle") {
      locationPrefix = "see/";
    }
    // Add other cities as needed: portland, sanfrancisco, etc.
    
    return `https://${city}.craigslist.org/search/${locationPrefix}${areaPath}sub?query=sublet`;
  }
}

export const craigslistMapper = CraigslistCityMapper.getInstance();
