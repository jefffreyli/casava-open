// src/app/api/listings/route.ts
import { NextResponse } from "next/server";
import { fetchFacebookPosts } from "../services/apifyService";
import { fetchCraigslistListings } from "../services/craigslistService";
import { extractListings, filterHousingPosts } from "../utils/listingExtractor";
import { Listing, ListingSource } from "@/types";

// not sure if this actually does anything since mostly managed by hook
const SIX_HOURS_IN_SECONDS = 6 * 60 * 60;

// RESPONSE CACHES HERE
export const revalidate = SIX_HOURS_IN_SECONDS;

export async function GET() {
  try {
    // Fetch both Facebook and Craigslist listings concurrently
    const [facebookListings, craigslistListings] = await Promise.allSettled([
      fetchFacebookListingsData(),
      fetchCraigslistListingsData(),
    ]);

    // Handle results from both platforms
    let combinedListings: Listing[] = [];

    // Add Facebook listings if successful
    if (facebookListings.status === "fulfilled") {
      combinedListings = [...facebookListings.value];
      console.log(`Added ${facebookListings.value.length} Facebook listings`);
    } else {
      console.error(
        "Error fetching Facebook listings:",
        facebookListings.reason
      );
    }

    // Add Craigslist listings if successful
    if (craigslistListings.status === "fulfilled") {
      // Slice to limit to a reasonable number that matches our requirements
      const limitedCraigslistListings = craigslistListings.value.slice(
        0,
        152 - combinedListings.length
      );
      combinedListings = [...combinedListings, ...limitedCraigslistListings];
      console.log(
        `Added ${limitedCraigslistListings.length} Craigslist listings`
      );
    } else {
      console.error(
        "Error fetching Craigslist listings:",
        craigslistListings.reason
      );
    }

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
    maxPosts: 25,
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
 */
async function fetchCraigslistListingsData(): Promise<Listing[]> {
  console.log("Fetching listings from Craigslist");
  const listings = await fetchCraigslistListings({
    location: "seattle",
    searchTerm: "sublet",
    maxListings: 100,
  });

  console.log(`Successfully fetched ${listings.length} Craigslist listings`);
  return listings;
}
