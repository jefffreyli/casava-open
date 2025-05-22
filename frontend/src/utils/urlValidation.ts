interface ValidationResult {
  isValid: boolean;
  error?: string;
  sanitizedUrl?: string;
}

/**
 * Validates if a URL is a valid Craigslist URL
 * @param url The URL to validate
 * @returns An object containing validation result and error message if any
 */
export const validateCraigslistUrl = (url: string): ValidationResult => {
  try {
    // First, ensure the URL is properly formatted
    const urlObj = new URL(url);

    // Check if the hostname ends with .craigslist.org
    if (!urlObj.hostname.endsWith(".craigslist.org")) {
      return {
        isValid: false,
        error:
          "URL must be from a Craigslist domain (e.g., sfbay.craigslist.org)",
      };
    }

    // Check if the pathname starts with /search/
    if (!urlObj.pathname.startsWith("/search/")) {
      return {
        isValid: false,
        error: "URL must be a Craigslist search URL (e.g., /search/sub)",
      };
    }

    // Sanitize the URL by removing any potentially harmful parameters
    const sanitizedUrl = new URL(url);
    const allowedParams = [
      "query",
      "sort",
      "postedToday",
      "bundleDuplicates",
      "search_distance",
      "postal",
      "min_price",
      "max_price",
      "availabilityMode",
      "sale_date",
    ];

    // Remove any parameters that are not in the allowed list
    for (const param of sanitizedUrl.searchParams.keys()) {
      if (!allowedParams.includes(param)) {
        sanitizedUrl.searchParams.delete(param);
      }
    }

    return {
      isValid: true,
      sanitizedUrl: sanitizedUrl.toString(),
    };
  } catch (error) {
    return {
      isValid: false,
      error: "Please enter a valid URL",
    };
  }
};
