import { NextResponse } from "next/server";
import { fetchFacebookPosts } from "../services/apifyService";
import { filterHousingPosts } from "../utils/listingExtractor";
export const dynamic = "force-dynamic"; // Do NOT cache this initially

export async function GET() {
  try {
    // fetch 20 posts initially then filter to housing related ones
    const posts = await fetchFacebookPosts({
      groupId: "I1895",
      maxPosts: 20,
    });

    // onyl get posts that seem to be housing-related
    const housingPosts = filterHousingPosts(posts);

    // Limit to 8 posts
    const limitedPosts = housingPosts.slice(0, 8);

    return NextResponse.json(limitedPosts);
  } catch (error) {
    console.error("Error in Facebook posts endpoint:", error);
    return NextResponse.json(
      { error: "Failed to fetch Facebook posts" },
      { status: 500 }
    );
  }
}
