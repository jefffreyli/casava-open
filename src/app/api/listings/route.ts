import { NextResponse } from "next/server";
import { fetchFacebookPosts } from "../services/apifyService";
import { extractListings, filterHousingPosts } from "../utils/listingExtractor";

// not sure if this ac tually does anything since mostly managed by hook
const SIX_HOURS_IN_SECONDS = 6 * 60 * 60;

// RESPONSE CACHES HERE
export const revalidate = SIX_HOURS_IN_SECONDS;

export async function GET() {
  try {
    console.log("Fetching listings from Facebook group");
    const posts = await fetchFacebookPosts({
      groupId: "I1895",
      maxPosts: 20,
    });

    console.log(
      `Fetched ${posts.length} posts, filtering for housing-related posts`
    );

    const housingPosts = filterHousingPosts(posts);
    console.log(`Found ${housingPosts.length} housing-related posts`);
    const limitedPosts = housingPosts.slice(0, 8);

    console.log("Processing posts to extract listing data");
    const listings = await extractListings(limitedPosts);
    console.log(`Successfully processed ${listings.length} listings`);

    return NextResponse.json(listings, {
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
