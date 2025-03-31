// src/app/api/services/craigslistService.ts
import { CraigslistListing } from "@/types";

const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN || "";

interface ApifyCraigslistOptions {
  location: string;
  searchTerm?: string;
  category?: string;
  maxListings?: number;
  searchDistance?: number;
}

/**
 * Fetches housing listings from Craigslist using Apify's Craigslist scraper
 */
export async function fetchCraigslistListings({
  location = "seattle",
  searchTerm = "sublet",
  category = "hhh", // housing
  maxListings = 35, // Updated default to match our target
  searchDistance = 6.1,
}: ApifyCraigslistOptions): Promise<CraigslistListing[]> {
  if (!APIFY_API_TOKEN) {
    throw new Error("APIFY_API_TOKEN is not set in environment variables");
  }

  console.log(
    `Fetching Craigslist listings for ${location} with search term "${searchTerm}", max: ${maxListings}`
  );

  // Use the exact URL as specified
  const searchUrl =
    "https://seattle.craigslist.org/search/seattle-wa/hhh?lat=47.6185&lon=-122.3347&query=sublet&search_distance=6.1#search=2~gallery~0";

  const url = `https://api.apify.com/v2/acts/7wpqd31J9bydMLMsa/run-sync-get-dataset-items?token=${APIFY_API_TOKEN}`;

  const body = {
    urls: [{ url: searchUrl }],
    paginationEnabled: true, // Enable pagination to get more results
    maxResults: maxListings, // Set the maximum number of results to fetch
    proxyConfiguration: {
      useApifyProxy: true,
    },
    maxAge: 25,
    maxConcurrency: 4,
  };

  console.log("Craigslist request body:", JSON.stringify(body));

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "force-cache", // use nextjs cache
    });

    console.log(`Apify Craigslist response status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Apify Craigslist error response:", errorText);
      throw new Error(
        `Failed to fetch Craigslist listings: ${response.status} ${response.statusText}`
      );
    }

    const data: any[] = await response.json();
    console.log(`Successfully fetched ${data.length} Craigslist listings`);

    // Process the raw Craigslist data into our application format
    return processCraigslistData(data);
  } catch (error) {
    console.error("Error fetching Craigslist listings:", error);
    throw error;
  }
}

/**
 * Process the raw Craigslist data into our application's listing format
 */
function processCraigslistData(rawData: any[]): CraigslistListing[] {
  if (!rawData || !Array.isArray(rawData)) {
    console.error("Invalid Craigslist data format:", rawData);
    return [];
  }

  return rawData
    .map((item: any) => {
      try {
        // Extract price
        let price = 0;
        if (item.price) {
          const priceMatch = item.price.match(/\$?(\d+(?:,\d{3})*(?:\.\d+)?)/);
          if (priceMatch) {
            price = parseFloat(priceMatch[1].replace(/,/g, ""));
          }
        }

        // Generate a unique ID
        const id = `cl_${
          item.id ||
          item.url?.split("/").pop() ||
          Math.random().toString(36).substring(2, 10)
        }`;

        // Extract image URLs from pics array
        const imageUrls = Array.isArray(item.pics) ? item.pics : [];

        // Extract date information
        const postDate = item.datetime ? new Date(item.datetime) : new Date();

        // Extract bedrooms/bathrooms
        const bedrooms = item.bedrooms
          ? parseInt(item.bedrooms, 10)
          : undefined;
        const bathrooms = item.bathrooms
          ? parseFloat(item.bathrooms)
          : undefined;

        // Determine availability dates
        let availableFrom = formatDate(postDate);
        if (item.availableFrom) {
          // Try to extract date from text like "available jun 15"
          const dateMatch = item.availableFrom.match(
            /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})/i
          );
          if (dateMatch) {
            const month = getMonthNumber(dateMatch[1]);
            const day = parseInt(dateMatch[2], 10);
            const year = new Date().getFullYear();
            availableFrom = formatDate(new Date(year, month - 1, day));
          }
        }

        // Default available until (3 months after available from)
        const fromDate = new Date(availableFrom);
        const availableUntil = formatDate(
          new Date(fromDate.getTime() + 90 * 24 * 60 * 60 * 1000)
        );

        // Determine utilities and parking
        const utilities_included =
          item.amenities?.some(
            (amenity: string) =>
              amenity.toLowerCase().includes("utilities") ||
              amenity.toLowerCase().includes("electric") ||
              amenity.toLowerCase().includes("water")
          ) || false;

        const parking = !item.amenities?.some((amenity: string) =>
          amenity.toLowerCase().includes("no parking")
        );

        // Get property type
        let property_type = determinePropertyType(
          item.title || "",
          item.post || ""
        );
        if (
          item.amenities?.some((amenity: string) =>
            amenity.includes("private room")
          )
        ) {
          property_type = "Private Room";
        } else if (
          item.amenities?.some((amenity: string) => amenity.includes("condo"))
        ) {
          property_type = "Condo";
        }

        return {
          id,
          source: "craigslist",
          title: item.title || "No Title",
          price,
          price_negotiable:
            item.title?.toLowerCase().includes("obo") ||
            item.post?.toLowerCase().includes("obo") ||
            item.post?.toLowerCase().includes("negotiable") ||
            false,
          property_type,
          bedrooms,
          bathrooms,
          location: item.location || "Seattle, WA",
          available_from: availableFrom,
          available_until: availableUntil,
          post_time: item.datetime || new Date().toISOString(),
          post_url: item.url || "",
          image_url: imageUrls,
          description: item.post || "",
          utilities_included,
          parking,
          intent: "OFFERING", // Default to offering for Craigslist
          contact_info:
            item.phoneNumbers?.join(", ") || "Contact via Craigslist",
        };
      } catch (error) {
        console.error("Error processing Craigslist item:", error, item);
        return null;
      }
    })
    .filter(Boolean) as CraigslistListing[];
}

/**
 * Helper function to get month number from month name
 */
function getMonthNumber(monthName: string): number {
  const months = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
  };
  const monthKey = monthName
    .toLowerCase()
    .substring(0, 3) as keyof typeof months;
  return months[monthKey] || 1; // Default to January if not found
}

/**
 * Determine property type from listing title and description
 */
function determinePropertyType(title: string, description: string): string {
  const combined = (title + " " + description).toLowerCase();

  if (combined.includes("studio")) return "Studio Apartment";
  if (
    combined.includes("1 bed") ||
    combined.includes("1 br") ||
    combined.includes("1 bedroom")
  )
    return "1 Bedroom Apartment";
  if (
    combined.includes("2 bed") ||
    combined.includes("2 br") ||
    combined.includes("2 bedroom")
  )
    return "2 Bedroom Apartment";
  if (
    combined.includes("3 bed") ||
    combined.includes("3 br") ||
    combined.includes("3 bedroom")
  )
    return "3 Bedroom Apartment";
  if (combined.includes("room for rent") || combined.includes("private room"))
    return "Private Room";
  if (combined.includes("shared room")) return "Shared Room";
  if (combined.includes("condo")) return "Condo";
  if (combined.includes("townhouse") || combined.includes("townhome"))
    return "Townhouse";
  if (combined.includes("sublet") || combined.includes("sublease"))
    return "Sublet";
  if (combined.includes("house")) return "House";

  // Default to apartment
  return "Apartment";
}

/**
 * Format date as YYYY-MM-DD
 */
function formatDate(date: Date): string {
  return date.toISOString().split("T")[0];
}
