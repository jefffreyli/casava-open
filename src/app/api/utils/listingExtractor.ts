// src/app/api/utils/listingExtractor.ts
import { FacebookPost, Listing, ProcessedListing } from "@/types";
import { processFacebookPost } from "../services/nlpService";

/**
 * Extract structured listings from Facebook posts
 */
export async function extractListings(
  posts: FacebookPost[]
): Promise<Listing[]> {
  if (!posts || posts.length === 0) {
    console.log("No posts to process");
    return [];
  }

  console.log(`Processing ${posts.length} posts to extract listings`);

  // Process posts in parallel
  const processedResults: ProcessedListing[] = await Promise.all(
    posts.map(async (post) => {
      console.log(`Processing post ID: ${post.id}`);
      console.log("Raw post data:", JSON.stringify(post, null, 2));

      const result = await processFacebookPost(post);
      console.log(`Processed post ID: ${post.id} - Success: ${result.success}`);

      if (!result.success) {
        console.error(`Processing failed for post ${post.id}:`, result.error);
      }

      return result;
    })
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
              let imageUrl = attachment.photo_image.uri;
              if (imageUrl && !imageUrl.startsWith("http")) {
                imageUrl = "https://" + imageUrl;
              }
              imageUrls.push(imageUrl);
            } else if (attachment.image && attachment.image.uri) {
              let imageUrl = attachment.image.uri;
              if (imageUrl && !imageUrl.startsWith("http")) {
                imageUrl = "https://" + imageUrl;
              }
              imageUrls.push(imageUrl);
            } else if (attachment.thumbnail) {
              let imageUrl = attachment.thumbnail;
              if (imageUrl && !imageUrl.startsWith("http")) {
                imageUrl = "https://" + imageUrl;
              }
              imageUrls.push(imageUrl);
            }
          });

          if (imageUrls.length > 0) {
            listing.image_url = imageUrls;
          }
        }
      }

      console.log(
        `Final processed listing for ${listing.id}:`,
        JSON.stringify(listing, null, 2)
      );
      return listing;
    });

  console.log(`Successfully extracted ${listings.length} listings`);
  return listings;
}

/**
 * Filter posts to only include housing-related content
 */
export function filterHousingPosts(posts: FacebookPost[]): FacebookPost[] {
  console.log(`Filtering ${posts.length} posts for housing-related content`);

  // More comprehensive housing keywords
  const housingKeywords = [
    "rent",
    "lease",
    "sublet",
    "sublease",
    "apartment",
    "studio",
    "room",
    "roommate",
    "looking for",
    "available",
    "move-in",
    "utilities",
    "bedroom",
    "bathroom",
    "house",
    "condo",
    "furnished",
    "unfurnished",
    "accommodation",
    "housing",
    "tenant",
    "sublettor",
    "flatmate",
    "housemate",
    "flat",
    "basement",
    "loft",
    "duplex",
    "rental",
    "share",
    "sharing",
    "seeking",
    "wanted",
    "listing",
    "unit",
    "space",
    "ISO", // In Search Of
    "offering",
    "place",
    "vacancy",
    "vacant",
  ];

  // Special case keywords that should be excluded to avoid false positives
  const exclusionKeywords = [
    "selling",
    "for sale",
    "buy",
    "buying",
    "purchased",
    "concert",
    "ticket",
    "furniture only",
    "selling furniture",
    "seeking advice",
    "question about",
    "I have compiled a list of sponsored",
  ];

  // Add array of exclusion phrases that indicate non-housing posts
  const exclusionPhrases = [
    "looking for recommendations",
    "anyone know a good",
    "need a plumber",
    "need a locksmith",
    "lost my keys",
    "lost my wallet",
    "found a",
    "pet sitting",
    "dog walker",
    "car for sale",
    "selling my car",
    "moving sale",
    "garage sale",
    "yard sale",
    "estate sale",
    "community event",
    "meetup",
    "restaurant recommendation",
    "food delivery",
    "anyone tried",
    "job opening",
    "hiring",
    "employment",
    "internship",
    "scholarship",
    "fundraiser",
    "donation",
    "in memoriam",
    "petition",
    "protest",
    "rally",
  ];

  // Get only housing-related posts
  const filteredPosts = posts.filter((post) => {
    const text = post.text.toLowerCase();

    // Check exclusion keywords first
    if (exclusionKeywords.some((keyword) => text.includes(keyword))) {
      console.log(`Post ${post.id} excluded due to exclusion keywords`);
      return false;
    }

    // Check exclusion phrases
    if (
      exclusionPhrases.some((phrase) => text.includes(phrase.toLowerCase()))
    ) {
      console.log(`Post ${post.id} excluded due to exclusion phrases`);
      return false;
    }

    // Check for housing keywords and price pattern
    const hasHousingKeywords = housingKeywords.some((keyword) =>
      text.includes(keyword.toLowerCase())
    );
    const hasPricePattern = /\$\d+/.test(text);

    const isHousingPost = hasHousingKeywords && hasPricePattern;

    if (isHousingPost) {
      console.log(`Post ${post.id} identified as housing-related`);
    } else {
      console.log(`Post ${post.id} is not housing-related`);
    }

    return isHousingPost;
  });

  console.log(`Found ${filteredPosts.length} housing-related posts`);
  return filteredPosts;
}
