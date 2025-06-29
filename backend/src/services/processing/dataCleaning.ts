// Sanitize strings to remove null bytes and other problematic characters
export function sanitizeString(input: string | null | undefined): string {
  if (!input) return '';
  
  return input
    .replace(/\x00/g, '') // Remove null bytes
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove other control characters except \n, \r, \t
    .replace(/\uFFFD/g, '') // Remove replacement characters
    .trim();
}

// Sanitize arrays of strings
export function sanitizeStringArray(input: string[] | null | undefined): string[] {
  if (!input || !Array.isArray(input)) return [];
  return input.map(str => sanitizeString(str)).filter(str => str.length > 0);
}

// Add repairJson function at the top level
export function repairJson(jsonString: string): string {
  // Basic JSON repair - remove any non-JSON text before/after the array
  const arrayMatch = jsonString.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    return arrayMatch[0];
  }
  throw new Error("Could not find valid JSON array in response");
}

// Craigslist noise reduction function
export function cleanCraigslistContent(content: string): string {
  if (!content) return content;

  // Common Craigslist noise patterns to remove
  const noisePatterns = [
    // QR code references
    /QR Code Link to This Post/gi,
    // Do NOT contact with spam, scam, or promotional offers
    /do NOT contact .*?spam.*?promotional/gi,
    /do NOT contact.*?solicitation/gi,
    // Posting ID references
    /post id:\s*\d+/gi,
    /posting id:\s*\d+/gi,
    // Copyright and legal text
    /© \d+ craigslist/gi,
    /avoid scams, deal locally/gi,
    /beware wiring.*?western union/gi,
    // Common spam phrases
    /click here to reply/gi,
    /reply to this post/gi,
    /flag this posting/gi,
    /best of craigslist/gi,
    // Repost warnings
    /this posting is being flagged/gi,
    /repost classifieds/gi,
    // Common boilerplate
    /\*\*\* NO PETS \*\*\*/gi,
    /\*\*\* NO SMOKING \*\*\*/gi,
    /background check required/gi,
    /first month.*last month.*deposit/gi,
    // Remove excessive punctuation
    /[!]{3,}/g,
    /[*]{3,}/g,
    /[-]{5,}/g,
    /[=]{3,}/g,
    // Remove excessive whitespace and line breaks
    /\n{3,}/g,
    /\s{3,}/g,
  ];

  let cleaned = content;

  // Apply noise reduction patterns
  noisePatterns.forEach((pattern) => {
    cleaned = cleaned.replace(pattern, " ");
  });

  // Final cleanup
  cleaned = cleaned
    .replace(/\s+/g, " ") // Normalize whitespace
    .replace(/^\s+|\s+$/g, "") // Trim
    .replace(/\n\s*\n/g, "\n"); // Remove empty lines

  return cleaned;
}

export function parseLocalDate(dateStr: string): Date {
  // "2024-06-12" → new Date(2024, 5, 12) (months are 0-indexed)
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
};
