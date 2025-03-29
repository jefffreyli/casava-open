import { FacebookPost, Listing, ProcessedListing } from "@/types";
import { processFacebookPost } from "../services/nlpService";

export async function extractListings(
  posts: FacebookPost[]
): Promise<Listing[]> {
  if (!posts || posts.length === 0) {
    return [];
  }

  const processedResults: ProcessedListing[] = await Promise.all(
    posts.map((post) => processFacebookPost(post))
  );

  // Filter out failed processing attempts and extract the data
  const listings: Listing[] = processedResults
    .filter((result) => result.success && result.data)
    .map((result) => {
      const listing = result.data as Listing;

      // Find the original post to preserve all attachments
      const originalPost = posts.find((post) => post.id === listing.id);
      if (originalPost) {
        // Ensure attachments are properly preserved
        if (originalPost.attachments) {
          listing.attachments = originalPost.attachments;

          // Also convert attachments to image_url array for backwards compatibility
          const imageUrls: string[] = [];

          originalPost.attachments.forEach((attachment) => {
            if (attachment.photo_image && attachment.photo_image.uri) {
              imageUrls.push(attachment.photo_image.uri);
            } else if (attachment.image && attachment.image.uri) {
              imageUrls.push(attachment.image.uri);
            } else if (attachment.thumbnail) {
              imageUrls.push(attachment.thumbnail);
            }
          });

          if (imageUrls.length > 0) {
            listing.image_url = imageUrls;
          }
        }
      }

      return listing;
    });

  return listings;
}

export function filterHousingPosts(posts: FacebookPost[]): FacebookPost[] {
  // Keywords that indicate a post is about housing/rentals
  const housingKeywords = [
    "rent",
    "lease",
    "sublet",
    "apartment",
    "room",
    "roommate",
    "looking for",
    "available",
    "move-in",
    "studio",
    "utilities",
    "bedroom",
    "bathroom",
    "house",
    "condo",
    "furnished",
    "unfurnished",
  ];

  return posts.filter((post) => {
    const text = post.text.toLowerCase();
    return (
      housingKeywords.some((keyword) => text.includes(keyword)) &&
      // Check if it has price pattern ($XXX)
      /\$\d+/.test(text)
    );
  });
}
