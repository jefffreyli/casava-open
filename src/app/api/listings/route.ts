// src/app/api/listings/route.ts
import { NextResponse } from "next/server";
import { fetchFacebookPosts } from "../services/apifyService";
import { fetchCraigslistListings } from "../services/craigslistService";
import { extractListings, filterHousingPosts } from "../utils/listingExtractor";
import { Listing, ListingSource } from "@/types";

// Cache duration: 6 hours
const SIX_HOURS_IN_SECONDS = 6 * 60 * 60;

// Total target listings count
const TARGET_LISTINGS_COUNT = 70;

// RESPONSE CACHES HERE
export const revalidate = SIX_HOURS_IN_SECONDS;

export async function GET() {
  try {
    // First, fetch Facebook listings
    console.log("Starting sequential fetch - Facebook first");
    const facebookListings = await fetchFacebookListingsData();
    console.log(`Fetched ${facebookListings.length} Facebook listings`);

    // Determine how many Craigslist listings to fetch to reach our target
    const craigslistListingsNeeded = Math.max(
      0,
      TARGET_LISTINGS_COUNT - facebookListings.length
    );
    console.log(
      `Need ${craigslistListingsNeeded} Craigslist listings to reach target of ${TARGET_LISTINGS_COUNT}`
    );

    // Then fetch Craigslist listings
    const craigslistListings = await fetchCraigslistListingsData(
      craigslistListingsNeeded
    );
    console.log(`Fetched ${craigslistListings.length} Craigslist listings`);

    // Combine the listings
    let combinedListings: Listing[] = [
      ...facebookListings,
      ...craigslistListings,
    ];
    console.log(`Total combined listings: ${combinedListings.length}`);

    // Sort all listings by post time (newest first)
    combinedListings.sort((a, b) => {
      const dateA = new Date(a.post_time).getTime();
      const dateB = new Date(b.post_time).getTime();
      return dateB - dateA; // Descending order (newest first)
    });

    // Ensure we have at least some listings
    if (combinedListings.length === 0) {
      throw new Error("No listings fetched from any source");
    }

    return NextResponse.json(combinedListings, {
      headers: {
        "Cache-Control": `s-maxage=${SIX_HOURS_IN_SECONDS}, stale-while-revalidate`,
      },
    });
  } catch (error) {
    console.error("Error in listings endpoint:", error);
    return NextResponse.json(
      { error: "Failed to process listings" },
      { status: 500 }
    );
  }
}

/**
 * Helper function to fetch and process Facebook listings
 */
async function fetchFacebookListingsData(): Promise<Listing[]> {
  console.log("Fetching listings from Facebook group");
  const posts = await fetchFacebookPosts({
    groupId: "577160885692636",
    maxPosts: 50, // Increased to get more potential posts
  });

  console.log(
    `Fetched ${posts.length} posts, filtering for housing-related posts`
  );

  const housingPosts = filterHousingPosts(posts);
  console.log(`Found ${housingPosts.length} housing-related posts`);

  console.log("Processing posts to extract listing data");
  const listings = await extractListings(housingPosts);

  // Tag listings with source
  const taggedListings = listings.map((listing) => ({
    ...listing,
    source: ListingSource.FACEBOOK,
  }));

  console.log(
    `Successfully processed ${taggedListings.length} Facebook listings`
  );
  return taggedListings;
}

/**
 * Helper function to fetch Craigslist listings
 * @param maxListings Maximum number of listings to fetch
 */
async function fetchCraigslistListingsData(
  maxListings: number = 35
): Promise<Listing[]> {
  if (maxListings <= 0) {
    console.log("No Craigslist listings needed, skipping fetch");
    return [];
  }

  console.log(`Fetching up to ${maxListings} listings from Craigslist`);
  const listings = await fetchCraigslistListings({
    location: "seattle",
    searchTerm: "sublet",
    maxListings: maxListings,
  });

  console.log(`Successfully fetched ${listings.length} Craigslist listings`);
  return listings;
}
