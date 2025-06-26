// Image processing utilities

import logger from "./logger.js";

/**
 * Deduplicate image URLs by removing duplicates with different resolutions,
 * keeping only the highest resolution version of each image.
 *
 * This function specifically:
 * 1. Validates and filters out invalid image URLs
 * 2. Groups remaining images by their base name for Craigslist images
 * 3. Keeps only the highest resolution version of each Craigslist image
 * 4. Preserves all other valid image URLs (Facebook, Airbnb, etc.)
 *
 * @param imageUrls Array of image URLs to deduplicate
 * @returns Array of deduplicated image URLs
 */
export function deduplicateImages(imageUrls: string[]): string[] {
  // Early return if empty or just one image
  if (!imageUrls || imageUrls.length <= 1) return imageUrls || [];

  // Separate Craigslist images from other sources
  const craigslistUrls: string[] = [];
  const otherUrls: string[] = [];

  imageUrls.forEach((url) => {
    try {
      const urlObj = new URL(url);
      if (urlObj.hostname === "images.craigslist.org") {
        craigslistUrls.push(url);
      } else {
        // Keep all other valid image URLs (Airbnb, Facebook, etc.)
        otherUrls.push(url);
      }
    } catch {
      // Skip invalid URLs
    }
  });

  // Process Craigslist images for deduplication, keep others as-is
  const deduplicatedCraigslistUrls =
    deduplicateCraigslistImages(craigslistUrls);

  // Combine deduplicated Craigslist images with other images
  return [...deduplicatedCraigslistUrls, ...otherUrls];
}

/**
 * Helper function to deduplicate specifically Craigslist images
 */
function deduplicateCraigslistImages(craigslistUrls: string[]): string[] {
  if (craigslistUrls.length === 0) return [];

  // Create a map to group images by their base filename
  const imageMap = new Map<string, string[]>();

  // Process each Craigslist image URL
  craigslistUrls.forEach((url) => {
    try {
      // Extract the filename part (everything after the last slash)
      const pathParts = url.split("/");
      const filename = pathParts[pathParts.length - 1];

      // Get the base filename without resolution suffix
      // Match patterns like: 00A0A_i80gC6KS4oO_0i40mC_600x450.jpg or without dimension suffix
      const baseNameMatch = filename.match(
        /^([^_]+_[^_]+)(?:_[^_]+)?(?:_\d+x\d+c?)?(\.\w+)$/
      );

      if (baseNameMatch) {
        const baseName = baseNameMatch[1] + baseNameMatch[2]; // e.g., 00A0A_i80gC6KS4oO.jpg

        if (!imageMap.has(baseName)) {
          imageMap.set(baseName, []);
        }
        imageMap.get(baseName)!.push(url);
      } else {
        // If no pattern match, keep the URL as is using the full filename as key
        if (!imageMap.has(filename)) {
          imageMap.set(filename, []);
        }
        imageMap.get(filename)!.push(url);
      }
    } catch (e) {
      // Skip invalid URLs - don't add to the map
    }
  });

  // For each group of similar images, pick the highest resolution one
  const result: string[] = [];

  imageMap.forEach((urls) => {
    // Sort by resolution, highest first
    const sortedUrls = [...urls].sort((a, b) => {
      // Extract resolution from URL if it exists
      const getResolution = (url: string): number => {
        const match = url.match(/_(\d+)x(\d+)c?\.\w+$/);
        if (match) {
          return parseInt(match[1]) * parseInt(match[2]); // width * height
        }
        return 0; // Default value for URLs without resolution
      };

      return getResolution(b) - getResolution(a);
    });

    // Add highest resolution (first after sorting)
    if (sortedUrls.length > 0) {
      result.push(sortedUrls[0]);
    }
  });

  return result;
}
