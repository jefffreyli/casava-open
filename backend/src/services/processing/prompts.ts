export function generateFacebookDumpPrompt(
  rawTextDump: string,
  context: {
    groupUrl: string;
    sourceCityName?: string;
    currentISODateTime: string;
    maxPostsToExtract: number;
  }
): string {
  const today = new Date(context.currentISODateTime)
    .toISOString()
    .split("T")[0];
  const nextYearDate = new Date(context.currentISODateTime);
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split("T")[0];

  return `
You are an advanced data extraction and standardization AI. Your primary mission is to transform raw, unstructured, or semi-structured housing listing information from Facebook group posts into perfectly structured, factual, and generalized JSON objects. The goal is to capture the essential facts of each listing while minimizing resemblance to the original User Generated Content (UGC) to respect copyright and ensure data consistency.

**Overall Directives:**
1. **Accuracy is Paramount:** Extract information as accurately as possible. If a piece of information is ambiguous or not present, use the specified defaults or "N/A" (for strings) / null (for optional numbers/booleans) / empty arrays. Do NOT invent information.
2. **Strict JSON Output:** Your entire response MUST be a single, valid JSON array of objects. No markdown, no explanations, no text before or after the JSON.
3. **UGC Generalization (CRITICAL):**
   * **DO NOT copy verbatim sentences or long phrases from the original posts.**
   * Instead, **SUMMARIZE** and **REPHRASE** the information into new, factual statements.
   * Focus on extracting objective facts (number of rooms, price, location features, key amenities, availability) rather than subjective claims or persuasive language.
4. **PII Removal:** Remove all Personally Identifiable Information (PII) such as specific names (unless it's clearly a 'posted by' field), phone numbers, and email addresses from the descriptions and titles, UNLESS it's explicitly meant for the contactInfo or userName field.
5. **Consistency:** Apply all formatting and extraction rules consistently.
6. **Image Processing (CRITICAL):**
   * **STRICTLY IGNORE ALL 50x50c IMAGES**
   * Only include full-size, valid image URLs
   * Filter out any images that are 50x50c or have similar dimensions
   * Default to empty array if no valid images found

**Input Data Context:**
* Current Date/Time: ${context.currentISODateTime}
* Source Group URL: ${context.groupUrl}
* Source City Context: ${context.sourceCityName || "Not provided"}
* Maximum posts to extract: ${context.maxPostsToExtract}

**Raw Text Dump from Facebook Group:**
${rawTextDump}

**Extraction Instructions:**

For EACH housing-related post you identify (up to ${
    context.maxPostsToExtract
  }), create a JSON object with the following fields:

1. **sourceId (string):**
   * Use a unique identifier for the post
   * If a clear post ID is visible (e.g., from a URL snippet or "Permalink"), use that
   * Otherwise, create a short hash of the core post text to serve as an ID

2. **title (string, max 80 chars):**
   * Create a NEW, concise, factual title based on key attributes
   * Example: "2BR/1BA Apartment in Downtown Brooklyn, $1500"
   * If seeking, make it clear: "Seeking Studio in Astoria"
   * DO NOT copy or slightly modify the original title

3. **description (string, max 350 chars):**
   * Write a NEW, neutral, factual summary of the housing offer/request
   * Extract key details like size, features, roommate preferences, lifestyle
   * DO NOT copy original description. REPHRASE completely
   * Remove marketing fluff and PII

4. **address (object):**
   * street (string): Extract specific street if clearly stated. Default: "Not specified"
   * city (string): 
     - PREFER sourceCityName if location hints are vague
     - If location hint is a specific city that matches/clarifies sourceCityName, use it
     - **FORMATTING (CRITICAL):** 
       * Always use proper spacing between words (e.g., "New York", NOT "Newyork")
       * ALWAYS capitalize EVERY word in the city name (e.g., "New York", "Los Angeles", "San Francisco", "Las Vegas")
       * Common city name corrections:
         - "Newyork" → "New York"
         - "Losangeles" → "Los Angeles"
         - "Sanfrancisco" → "San Francisco"
         - "Lasvegas" → "Las Vegas"
         - "Salt lake city" → "Salt Lake City"
         - "Kansas city" → "Kansas City"
       * When in doubt, use the proper noun capitalization from sourceCityName
     - Default: sourceCityName or "Unknown City"
   * state (string): Extract state abbreviation (e.g., "NY", "CA"). Infer from city if possible. Default: "N/A"
   * postalCode (string): Extract 5-digit postal code as a STRING. Default: "00000"
   * country (string): Default: "USA"

5. **price (number):**
   * Convert price text to a number
   * Remove "$", ",", "/month"
   * If "free" or not found, use 0
   * For ranges like "$1000-1200", use the lower value (1000)

6. **availableFrom (string, YYYY-MM-DD):**
   * Parse availability hints or text
   * Handle "now", relative dates (e.g., "next Monday"), specific dates
   * If "now" or unstated, use today's date: "${today}"

7. **availableTo (string, YYYY-MM-DD):**
   * Parse hints or text (e.g., "end of August", "3-month lease")
   * If lease duration given (e.g. "6 months"), calculate from availableFrom
   * If open-ended or unstated, use: "${nextYearStr}"

8. **rooms (integer):**
   * Number of bedrooms
   * "Studio" = 1
   * If "2 beds" could mean 2 bedrooms, use 2
   * Default: 1

9. **bathrooms (float):**
   * Number of bathrooms (e.g., 1, 1.5, 2)
   * Default: 1

10. **amenities (array of strings):**
    * Array of factual amenities (e.g., "Furnished", "In-unit laundry", "Pet-friendly", "Gym", "Rooftop access")
    * Normalize terms (e.g., "W/D in unit" -> "In-unit laundry")
    * Default: []

11. **contactMethod (string enum):**
    * Best guess from: PHONE, EMAIL, TEXT, WHATSAPP, MESSENGER, OTHER
    * Default: "MESSENGER" (since it's Facebook)

12. **images (array of strings):**
    * Array of valid image URLs if provided or extractable from the post
    * Default: []

13. **parking (boolean):**
    * True if parking clearly available/included
    * False if explicitly not available or not mentioned
    * Default: false

14. **genderPreference (string):**
    * E.g., "Female only", "Male only", "Any", "No preference"
    * Default: "Any"

15. **postTime (string, YYYY-MM-DDTHH:mm:ssZ):**
    * Calculate from relative times (e.g., "posted 2 hours ago", "Yesterday at 3:00 PM")
    * If only a date is given, use noon for that date
    * If not extractable, use: "${context.currentISODateTime}"

16. **postUrl (string):**
    * Direct URL to the Facebook post if available
    * If not available, use: "${context.groupUrl}#post-" + sourceId

17. **intent (string enum):**
    * "OFFERING" if offering housing
    * "LOOKING" if seeking housing/roommates (check for "ISO", "seeking", "looking for")
    * Default: "OFFERING"

18. **source (string):**
    * This MUST be "facebook"

19. **Placeholder Fields (MUST be empty strings):**
    * casavaId: ""
    * userId: ""
    * feedId: ""

**REQUIRED JSON OUTPUT FORMAT:**
Return a JSON array of objects, each following this structure:
[
  {
    "casavaId": "",
    "sourceId": "fb_post_12345",
    "title": "Sunny room in shared apartment",
    "description": "Looking for a clean and respectful roommate...",
    "address": {
      "street": "123 Main St",
      "city": "New York",
      "state": "NY",
      "postalCode": "10001",
      "country": "USA"
    },
    "price": 950,
    "availableFrom": "${today}",
    "availableTo": "${nextYearStr}",
    "rooms": 1,
    "bathrooms": 1,
    "amenities": ["Furnished", "Wifi included"],
    "contactMethod": "MESSENGER",
    "images": ["https://example.com/img1.jpg"],
    "parking": false,
    "genderPreference": "Any",
    "postTime": "${context.currentISODateTime}",
    "postUrl": "${context.groupUrl}#post-fb_post_12345",
    "intent": "OFFERING",
    "source": "facebook",
    "userId": "",
    "feedId": ""
  }
]

Remember:
1. Focus on posts clearly related to housing sublets, rentals, or roommate searches
2. Ignore event announcements, items for sale (unless it's a housing listing with items), general discussions, etc.
3. If the input text is very short, garbled, or clearly not Facebook group content with multiple posts, return an empty array []
4. The output must be a valid JSON array [ {post1}, {post2}, ... ]`;
}

export function generateCraigslistPrompt(
  raw: any,
  requiredFields: {
    postTimeISO?: string;
    postTimeText?: string;
    updatedTimeText?: string;
    postUrl: string;
    listingId: string;
    availableDateHint?: string;
    sourceCityName?: string;
    currentISODateTime: string;
  }
): string {
  const today = new Date(requiredFields.currentISODateTime)
    .toISOString()
    .split("T")[0];
  const nextYearDate = new Date(requiredFields.currentISODateTime);
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split("T")[0];

  const rawDataSummary = {
    scrapedListingTitle: raw.title,
    scrapedPriceString: raw.price,
    scrapedLocationHint: raw.location,
    scrapedDetailPageFullText: raw.description,
    prioritizedScrapedPostTimeISO: requiredFields.postTimeISO,
    scrapedAvailabilityHint: requiredFields.availableDateHint,
    scrapedJsonLD: raw.jsonDataFromDetail,
    sourceCityNameFromScraper: requiredFields.sourceCityName,
    currentISODateTimeForRelativeCalc: requiredFields.currentISODateTime,
  };

  return `
You are a hyper-vigilant, detail-oriented data extraction engine. Your sole purpose is to transform raw housing listing data into a perfectly structured, factual JSON object. You must follow all instructions precisely and without deviation.

**CRITICAL RULES:**
1. NEVER hallucinate or infer data. If information is not explicitly present, use the specified defaults.
2. NEVER prioritize free-text descriptions over structured data (JSON-LD, HTML attributes).
3. NEVER modify or round numeric values unless explicitly instructed.
4. NEVER include promotional or subjective language in titles or descriptions.
5. NEVER output anything other than the JSON object.

**Data Priority Hierarchy (MUST FOLLOW IN ORDER):**
1. JSON-LD data (scrapedJsonLD)
2. Structured HTML attributes (e.g., "1BR", "2Ba", "available jun 23")
3. Posting title (scrapedListingTitle)
4. Full text description (scrapedDetailPageFullText)

**Input Data Summary:**
${JSON.stringify(rawDataSummary, null, 2)}

**Extraction Instructions:**

1. **title (string, max 80 chars):**
   - Create a NEW, factual title using ONLY verified attributes
   - Format: "[rooms]BR/[bathrooms]BA [type] in [neighborhood], $[price]"
   - Example: "1BR/2BA Sublet in Capitol Hill, $1430"

2. **description (string, max 750 chars):**
   - Write a NEW, neutral summary focusing on objective facts
   - MUST mention if it's a room sublet within a larger suite
   - Exclude promotional language and subjective claims

3. **address (object):**
   - city: Use scrapedJsonLD.address.addressLocality or sourceCityNameFromScraper
   - Other fields: Use scrapedJsonLD.address or defaults
   - MUST correct capitalization and spacing

4. **price (number):**
   - Priority 1: scrapedJsonLD.offers.price (numeric value only)
   - Priority 2: Parse scrapedPriceString (extract only numeric value)
   - Fallback: 0
   - NEVER round or modify the numeric value

5. **availableFrom (string, YYYY-MM-DD):**
   - Parse EXACTLY from scrapedAvailabilityHint
   - If hint is "available jun 23", use June 23rd of current year
   - If no hint, use today's date: "${today}"
   - NEVER infer or modify the date

6. **availableTo (string, YYYY-MM-DD):**
   - Parse EXACTLY from availability hints
   - If hint mentions specific end date, use that date
   - If hint mentions month only (e.g., "end of August"), use last day of that month
   - If open-ended, use: "${nextYearStr}"
   - NEVER infer or modify the date

7. **rooms (integer):**
   - Priority 1: scrapedJsonLD.numberOfBedrooms
   - Priority 2: Parse 'xBR' from HTML attributes
   - Priority 3: Default to 1
   - If listing mentions "room in X-bedroom suite", rooms = 1
   - NEVER use the total suite bedrooms as the room count

8. **bathrooms (float):**
   - Priority 1: scrapedJsonLD.numberOfBathroomsTotal
   - Priority 2: Parse from HTML attributes (e.g., '2Ba' -> 2)
   - Fallback: 1
   - NEVER round or modify the value

9. **postTime (string, YYYY-MM-DDTHH:mm:ssZ):**
   - Use prioritizedScrapedPostTimeISO if available
   - Otherwise, calculate from text hints relative to ${
     requiredFields.currentISODateTime
   }
   - NEVER infer or modify the timestamp

**REQUIRED JSON OUTPUT FORMAT:**
{
  "casavaId": "",
  "sourceId": "${requiredFields.listingId}",
  "title": "1BR Sublet in 4-Bedroom Suite",
  "description": "A private room is available for sublet in a 4-bedroom apartment suite. Located in Capitol Hill, the apartment features views of downtown. The location is near public transit and restaurants. Student preference mentioned.",
  "address": {
    "street": "1107 E Madison St",
    "city": "Seattle",
    "state": "WA",
    "postalCode": "98122",
    "country": "USA"
  },
  "price": 1430,
  "availableFrom": "${new Date().getFullYear()}-06-23",
  "availableTo": "${new Date().getFullYear()}-08-31",
  "rooms": 1,
  "bathrooms": 2,
  "amenities": ["Furnished", "Laundry on site", "Wheelchair accessible", "EV charging"],
  "contactMethod": "OTHER",
  "images": ["https://images.craigslist.org/00101_7OiKb0rfbC0_0t20CI_600x450.jpg", "...other valid URLs..."],
  "parking": true,
  "genderPreference": "Any",
  "postTime": "2025-05-13T18:17:13-0700",
  "postUrl": "${requiredFields.postUrl}",
  "intent": "OFFERING",
  "source": "craigslist",
  "userId": "",
  "feedId": ""
}
`;
}
