import logger from "../utils/logger.js";

/**
 * URL normalizer for consistent comparison across different platforms
 *
 * Example:
 * Raw URL: https://craigslist.org/listing/123?session=abc&timestamp=456
 * Normalized: https://craigslist.org/listing/123
 * This prevents treating the same listing as "new" just because session parameters changed.
 */
export class UrlNormalizer {
  /**
   * Normalize URLs for consistent comparison across different platforms
   */
  static normalizeUrlForComparison(url: string, sourceType: string): string {
    if (!url) return url;

    try {
      const urlObj = new URL(url);

      // Build normalized URL - remove query parameters and fragments for all platforms
      const normalizedUrl = `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;

      return normalizedUrl;
    } catch (error) {
      logger.warn(
        `[UrlNormalizer] Failed to parse URL: ${url} for platform: ${sourceType}. Using original URL.`,
        { error: (error as Error).message }
      );
      return url;
    }
  }

  /**
   * Normalize an array of URLs for a specific platform
   */
  static normalizeUrls(urls: string[], sourceType: string): string[] {
    return urls.map((url) => this.normalizeUrlForComparison(url, sourceType));
  }

  /**
   * Check if two URLs are equivalent after normalization
   */
  static areUrlsEquivalent(
    url1: string,
    url2: string,
    sourceType: string
  ): boolean {
    const normalized1 = this.normalizeUrlForComparison(url1, sourceType);
    const normalized2 = this.normalizeUrlForComparison(url2, sourceType);
    return normalized1 === normalized2;
  }

  /**
   * Find new URLs by comparing against a snapshot
   */
  static findNewUrls(
    currentUrls: string[],
    snapshotUrls: string[],
    sourceType: string
  ): string[] {
    const normalizedSnapshot = this.normalizeUrls(snapshotUrls, sourceType);

    return currentUrls.filter((url) => {
      const normalizedUrl = this.normalizeUrlForComparison(url, sourceType);
      return !normalizedSnapshot.includes(normalizedUrl);
    });
  }
}
