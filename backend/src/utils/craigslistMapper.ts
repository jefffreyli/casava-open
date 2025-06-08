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
    const primaryLocation = destination.split(",")[0].toLowerCase().trim();
    if (this.cityMap.has(primaryLocation)) {
      const mapping = this.cityMap.get(primaryLocation)!;
      logger.debug(
        `[CraigslistMapper] Found special mapping for "${primaryLocation}" to city: ${mapping.city}`
      );
      return this.buildUrl(mapping.city, mapping.area);
    }

    // Check for a direct subdomain match using the primary location.
    if (this.domains.has(primaryLocation)) {
      logger.debug(
        `[CraigslistMapper] Found direct domain match for "${primaryLocation}"`
      );
      return this.buildUrl(primaryLocation);
    }

    // Try to find a match by replacing spaces (e.g., "san diego" -> "sandiego")
    const noSpaceLocation = primaryLocation.replace(/\s+/g, "");
    if (this.domains.has(noSpaceLocation)) {
      logger.debug(
        `[CraigslistMapper] Found direct domain match after removing spaces for "${noSpaceLocation}"`
      );
      return this.buildUrl(noSpaceLocation);
    }

    logger.warn(
      `[CraigslistMapper] Could not generate URL for destination: "${destination}" (processed as: "${primaryLocation}")`
    );
    return null;
  }

  // Private helper to construct the final URL string
  private buildUrl(city: string, area?: string): string {
    const areaPath = area ? `${area}/` : "";
    return `https://${city}.craigslist.org/search/${areaPath}sub?query=sublet`;
  }
}

export const craigslistMapper = CraigslistCityMapper.getInstance();
