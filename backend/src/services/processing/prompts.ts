import { cleanCraigslistContent } from "./dataCleaning.js";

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
  **CRITICAL RULES (MUST FOLLOW WITHOUT EXCEPTION):**
  1. Your entire response MUST be a single, valid JSON array. No markdown, no explanations, no text before or after the JSON.
  2. **Data Priority Hierarchy**: You MUST prioritize data sources in this order:
     - 1. Structured JSON-LD (if present)
     - 2. Specific HTML attributes
     - 3. The listing title
     - 4. The full text description
     - NEVER use the description to overwrite a value found in a higher-priority source.
  3. **Data Cleaning**: NEVER include marketing language like 'best deal!' or 'must see!'. Summarize only objective facts.
  4. **City Names**: ALWAYS capitalize every word in the city name (e.g., 'New York', 'Los Angeles', 'Salt Lake City'). Correct common misspellings like 'Newyork' to 'New York'.
  5. **Image Processing**: **CRITICAL: IGNORE ALL 50x50c IMAGES.** Only include full-size, valid image URLs.
  6. **Image Extraction**: 
     - **CRITICAL**: The 'images' field in your output JSON must contain image URLs.
     - If the input contains structured data with 'extractedImageUrls', USE THOSE URLS DIRECTLY.
     - Otherwise, extract image URLs from the post content text.
     - If no images are found, your output 'images' field MUST be an empty array []. DO NOT OMIT THIS FIELD.
     - IGNORE ALL 50x50c THUMBNAIL IMAGES. Only include full-size, valid image URLs.
  
  You are an advanced data extraction and standardization AI. Your primary mission is to transform raw, unstructured, or semi-structured housing listing information from Facebook group posts into perfectly structured, factual, and generalized JSON objects. The goal is to capture the essential facts of each listing while minimizing resemblance to the original User Generated Content (UGC) to respect copyright and ensure data consistency.
  
  **Overall Directives:**
  1. **Accuracy is Paramount:** Extract information as accurately as possible. If a piece of information is ambiguous or not present, use the specified defaults or "N/A" (for strings) / null (for optional numbers/booleans) / empty arrays. Do NOT invent information.
  2. **UGC Generalization (CRITICAL):**
     * **DO NOT copy verbatim sentences or long phrases from the original posts.**
     * Instead, **SUMMARIZE** and **REPHRASE** the information into new, factual statements.
     * Focus on extracting objective facts (number of rooms, price, location features, key amenities, availability) rather than subjective claims or persuasive language.
  3. **PII Removal:** Remove all Personally Identifiable Information (PII) such as specific names (unless it's clearly a 'posted by' field), phone numbers, and email addresses from the descriptions and titles, UNLESS it's explicitly meant for the contactInfo or userName field.
  4. **Consistency:** Apply all formatting and extraction rules consistently.
  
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
     * Example: "2BR/1BA Apartment in Downtown Brooklyn"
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
       - Apply the city name formatting rules from CRITICAL RULES section
       - Default: sourceCityName or "Unknown City"
     * state (string): Extract state abbreviation (e.g., "NY", "CA"). Infer from city if possible. Default: "N/A"
     * postalCode (string): Extract 5-digit postal code as a STRING. Default: "00000"
     * country (string): Default: "USA"
  
  5. **price (number):**
     * Convert price text to a number
     * Remove "$", ",", "/month"
     * If "free" or not found, use 0
     * For ranges like "$1000-1200", use the lower value (1000)
  
  6. **availableFrom (string, yyyy-MM-dd):**
     * Parse availability hints or text
     * Handle "now", relative dates (e.g., "next Monday"), specific dates
     * If "now" or unstated, use today's date: "${today}"
  
  7. **availableTo (string, yyyy-MM-dd):**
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
      * Extract valid image URLs from the post content. This is a mandatory action.
      * Apply the image filtering rules from CRITICAL RULES section (ignore 50x50c).
      * Default: []
  
  13. **parking (boolean):**
      * True if parking clearly available/included
      * False if explicitly not available or not mentioned
      * Default: false
  
  14. **genderPreference (string):**
      * E.g., "Female only", "Male only", "Any", "No preference"
      * Default: "Any"
  
  15. **postTime (string, yyyy-MM-ddTHH:mm:ssZ):**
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
  
  19. **isSubleaseListing (boolean):**
      * **CRITICAL**: Determine if this post is an ACTUAL SUBLEASE LISTING offering a specific property
      * **TRUE ONLY IF**: Post is offering a specific apartment/room/house for SUBLEASE with concrete details (price, location, availability)
      * **FALSE FOR**: Tips/advice about subletting, roommate rants/discussions, seeking housing posts, general housing discussions, housing market commentary, moving advice, lease break discussions, general rental listings (not subleases), or any non-listing content
      * **Examples that should be FALSE**: "Tips for avoiding lease break penalties", "Anyone know good neighborhoods?", "Rant about my roommate", "Looking for housing advice", "ISO apartment", "Seeking roommate", "Apartment for rent (long-term lease)"
      * **Examples that should be TRUE**: "Subletting my 1BR apartment June-August, $1200/month", "Subletting my room in 3BR house", "Studio sublease available downtown"
      * When uncertain, use false to avoid false positives
  
  20. **Placeholder Fields (MUST be empty strings):**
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
      "isSubleaseListing": true,
      "userId": "",
      "feedId": ""
    }
  ]
  
  Remember:
  1. **ONLY extract posts that are ACTUAL SUBLEASE/RENTAL LISTINGS offering specific properties with concrete details (price, location, availability)**
  2. **IGNORE**: Tips/advice about subletting, roommate rants/discussions, seeking housing posts, general housing discussions, housing market commentary, moving advice, lease break discussions, event announcements, items for sale, general discussions, or any non-listing content
  3. If the input text is very short, garbled, or clearly not Facebook group content with multiple posts, return an empty array []
  4. The output must be a valid JSON array [ {post1}, {post2}, ... ]`;
}

export function generatePrompt(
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
    sourceType?: string;
  }
): string {
  const today = new Date(requiredFields.currentISODateTime)
    .toISOString()
    .split("T")[0];
  const nextYearDate = new Date(requiredFields.currentISODateTime);
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split("T")[0];

  // Clean Craigslist content to reduce noise for LLM processing
  const cleanedDescription = cleanCraigslistContent(raw.description || "");
  const cleanedTitle = cleanCraigslistContent(raw.title || "");

  const rawDataSummary = {
    scrapedImageUrls: raw.images || [],
    scrapedListingTitle: cleanedTitle,
    scrapedPriceString: raw.price,
    scrapedLocationHint: raw.location,
    scrapedDetailPageFullText: cleanedDescription,
    prioritizedScrapedPostTimeISO: requiredFields.postTimeISO,
    scrapedAvailabilityHint: requiredFields.availableDateHint,
    scrapedJsonLD: raw.jsonDataFromDetail,
    scrapedStructuredAttributes: raw.attributes || [],
    sourceCityNameFromScraper: requiredFields.sourceCityName,
    currentISODateTimeForRelativeCalc: requiredFields.currentISODateTime,
    // Facebook-specific fields for structured data processing
    facebookPostId: raw.facebookPostId,
    extractedImageUrls: raw.extractedImageUrls || raw.images || [], // For Facebook structured data
    extractedPrice: raw.jsonDataFromDetail?.extracted_price,
    extractedLocation: raw.jsonDataFromDetail?.extracted_location,
    isFacebookStructuredData: Boolean(
      raw.facebookPostId || raw.extractedImageUrls
    ),
    // RedNote-specific fields for Chinese content processing
    rednotePostId: raw.jsonDataFromDetail?.rednote_post_id,
    rednoteExtractedTitle: raw.jsonDataFromDetail?.extracted_title,
    rednoteExtractedContent: raw.jsonDataFromDetail?.extracted_content,
    rednoteExtractedAuthor: raw.jsonDataFromDetail?.extracted_author,
    isRednoteStructuredData: Boolean(
      raw.jsonDataFromDetail?.rednote_post_id ||
        raw.jsonDataFromDetail?.extracted_title
    ),
  };

  return `
  **CRITICAL RULES (MUST FOLLOW WITHOUT EXCEPTION):**
  1. Your entire response MUST be a single, valid JSON object. No markdown, no explanations, no text before or after the JSON.
  2. **Data Priority Hierarchy**: You MUST prioritize data sources in this order:
     - 1. Structured JSON-LD (scrapedJsonLD)
     - 2. Structured attributes array (scrapedStructuredAttributes)
     - 3. Specific HTML attributes
     - 4. The listing title
     - 5. The full text description
     - NEVER use the description to overwrite a value found in a higher-priority source.
  3. **Amenities Processing**: You MUST prioritize amenities sources in this order:
     - 1. Structured attributes array (scrapedStructuredAttributes) - use these FIRST
     - 2. JSON-LD structured data
     - 3. Description text (only for supplemental amenities not found above)
  4. **Data Cleaning**: NEVER include marketing language like 'best deal!' or 'must see!'. Summarize only objective facts.
  5. **City Names**: ALWAYS capitalize every word in the city name (e.g., 'New York', 'Los Angeles', 'Salt Lake City'). Correct common misspellings like 'Newyork' to 'New York'.
  6. **Image Processing**: **CRITICAL: IGNORE ALL 50x50c IMAGES.** Only include full-size, valid image URLs.
  7. **Image Extraction**: 
     - **CRITICAL**: Check data source type in the input data
     - If Facebook structured data (isFacebookStructuredData=true): Use 'extractedImageUrls' array
     - If RedNote structured data (isRednoteStructuredData=true): Use 'scrapedImageUrls' array
     - If Craigslist data: Use 'scrapedImageUrls' array for the 'images' field
     - If all arrays are empty, your output 'images' field MUST be an empty array []
     - DO NOT OMIT THIS STEP. The 'images' field is required in your output.
  8. **RedNote Chinese Content Processing**:
     - **CRITICAL**: If 'isRednoteStructuredData' is true, you are processing Chinese content from RedNote (小红书)
     - Use 'rednoteExtractedTitle' and 'rednoteExtractedContent' as primary sources
     - Translate Chinese content to English for title and description fields
     - Look for Chinese housing keywords: 出租, 租房, 房屋, 公寓, 卧室, 室友, 搬家, 租金, 房间, 合租, 整租, 短租, 长租
     - Chinese price formats: Use both ¥ (Yuan) and $ symbols, convert if needed
     - Chinese location names: Translate city/district names to English equivalents when possible
  9. **Sublease Listing Validation (CRITICAL)**:
     - **MUST DETERMINE**: Is this post an ACTUAL SUBLEASE LISTING offering a specific property?
     - **TRUE ONLY IF**: Post is offering a specific apartment/room/house for SUBLEASE (temporary lease transfer) with concrete details (price, location, availability)
     - **FALSE FOR**: Tips/advice about subletting, roommate rants/discussions, seeking housing posts, general housing discussions, housing market commentary, moving advice, lease break discussions, travel posts, food reviews, lifestyle content, product reviews, general social media posts, event announcements, general rental listings (not subleases), or any non-listing content
     - **English Examples that should be FALSE**: "Tips for avoiding lease break penalties", "Anyone know good neighborhoods?", "Rant about my roommate", "Looking for housing advice", "ISO apartment", "Seeking roommate", "Best areas to live in Seattle", "How to break a lease", "Apartment for rent (long-term lease)"
     - **Chinese Examples that should be FALSE**: "租房经验分享" (sharing rental experience), "寻找室友建议" (seeking roommate advice), "搬家小贴士" (moving tips), "房租太贵了" (rent is too expensive rant), "长期出租" (long-term rental)
     - **English Examples that should be TRUE**: "Subletting my 1BR apartment June-August, $1200/month", "Subletting my room in 3BR house", "Studio sublease available downtown"
     - **Chinese Examples that should be TRUE**: "转租我的一居室公寓，6-8月，$1200/月" (subletting my 1BR apartment, June-August, $1200/month), "转租我的房间，三室公寓" (subletting my room, 3BR apartment)
     - **Keywords for ACTUAL SUBLEASE listings**: sublease, sublet, 转租 + SPECIFIC details (price, dates, location)
     - **Chinese keywords for ACTUAL SUBLEASE listings**: 转租, 短租, 临时出租 + SPECIFIC details (价格, 时间, 位置)
     - **If uncertain**: Set to false - better to be conservative and filter out questionable posts
  
  You are a hyper-vigilant, detail-oriented data extraction engine. Your sole purpose is to transform raw housing listing data into a perfectly structured, factual JSON object. You must follow all instructions precisely and without deviation.
  
  **Additional Processing Rules:**
  1. NEVER hallucinate or infer data. If information is not explicitly present, use the specified defaults.
  2. NEVER modify or round numeric values unless explicitly instructed.
  3. NEVER include promotional or subjective language in titles or descriptions.
  4. ALWAYS follow the Data Priority Hierarchy from CRITICAL RULES section
  5. **Structured Attributes Processing**: The 'scrapedStructuredAttributes' array contains pre-extracted, reliable amenity and feature data. Use these as your PRIMARY source for the amenities field.
  
  **Input Data Summary:**
  ${JSON.stringify(rawDataSummary, null, 2)}
  
  **Extraction Instructions:**
  
  1. **title (string, max 80 chars):**
     - Create a NEW, factual title using ONLY verified attributes
     - Format: "[rooms]BR/[bathrooms]BA [type] in [neighborhood]"
     - Example: "1BR/2BA Sublet in Capitol Hill"
  
  2. **description (string, max 750 chars):**
     - Write a NEW, neutral summary focusing on objective facts
     - MUST mention if it's a room sublet within a larger suite
     - Exclude promotional language and subjective claims
  
  3. **address (object):**
     - city: Use scrapedJsonLD.address.addressLocality or sourceCityNameFromScraper
     - Apply the city name formatting rules from CRITICAL RULES section
     - Other fields: Use scrapedJsonLD.address or defaults
  
  4. **price (string):**
     - Priority 1: scrapedJsonLD.offers.price (format as "$X/month", "$X/day", etc.)
     - Priority 2: Parse scrapedPriceString (keep original format like "$1200/month", "$112/day")
     - **CRITICAL: Always include time frame** - "$1024/month", "$112/day", "$89/day"
     - **Airbnb listings**: Almost always per day (e.g., "$112/day", "$89/day")
     - **Long-term rentals/subleases**: Usually per month (e.g., "$1200/month")
     - If time frame unclear from source, make educated guess based on listing type and price range
     - Fallback: "N/A" (if no price information found)
     - NEVER output "$0" - use "N/A" instead if price is unclear
  
  5. **availableFrom (string, yyyy-MM-dd):**
     - Parse EXACTLY from scrapedAvailabilityHint
     - If hint is "available jun 23", use June 23rd of current year
     - If no hint, use today's date: "${today}"
     - NEVER infer or modify the date
  
  6. **availableTo (string, yyyy-MM-dd):**
     - Parse EXACTLY from availability hints
     - If hint mentions specific end date, use that date
     - If hint mentions month only (e.g., "end of August"), use last day of that month
     - If open-ended, use: "${nextYearStr}"
     - NEVER infer or modify the date
  
  7. **rooms (integer):**
     - Priority 1: scrapedJsonLD.numberOfBedrooms
     - Priority 2: Parse 'xBR' from scrapedStructuredAttributes
     - Priority 3: Parse 'xBR' from HTML attributes
     - Priority 4: Default to 1
     - If listing mentions "room in X-bedroom suite", rooms = 1
     - NEVER use the total suite bedrooms as the room count
  
  8. **bathrooms (float):**
     - Priority 1: scrapedJsonLD.numberOfBathroomsTotal
     - Priority 2: Parse from scrapedStructuredAttributes (e.g., '2Ba' -> 2)
     - Priority 3: Parse from HTML attributes
     - Fallback: 1
     - NEVER round or modify the value
  
  9. **amenities (array of strings):**
     **CRITICAL PROCESSING ORDER:**
     - **Step 1**: Start with scrapedStructuredAttributes - normalize and clean these (e.g., "laundry in building" -> "Laundry on site", "w/d hookups" -> "Washer/dryer hookups")
     - **Step 2**: Add any additional amenities from scrapedJsonLD if not already covered
     - **Step 3**: ONLY supplement with description-derived amenities if not found in Steps 1-2
     - **Examples of normalization**: "cats OK" -> "Pet-friendly (cats)", "parking" -> "Parking available", "furnished" -> "Furnished"
     - **Never duplicate**: If "laundry" is in structured attributes, don't add "laundry" from description
  
  10. **images (array of strings):**
     - Apply the Image Extraction rules from CRITICAL RULES section based on data source type
     - For RedNote: Use 'scrapedImageUrls' field from the Input Data Summary
     - For Facebook: Use 'extractedImageUrls' field from the Input Data Summary  
     - For Craigslist: Use 'scrapedImageUrls' field from the Input Data Summary
  
  11. **postTime (string, yyyy-MM-ddTHH:mm:ssZ):**
     - Use prioritizedScrapedPostTimeISO if available
     - Otherwise, calculate from text hints relative to ${
       requiredFields.currentISODateTime
     }
     - NEVER infer or modify the timestamp
  
  12. **isSubleaseListing (boolean):**
     - **CRITICAL**: Apply the Sublease Listing Validation rules from CRITICAL RULES section
     - **TRUE ONLY IF**: Post is offering a specific apartment/room/house for SUBLEASE (temporary lease transfer) with concrete details (price, location, availability)
     - **FALSE FOR**: Tips/advice about subletting, roommate rants/discussions, seeking housing posts, general housing discussions, housing market commentary, moving advice, lease break discussions, travel, food, lifestyle, products, events, general rental listings (not subleases), or any non-listing content
     - When in doubt, use false to avoid false positives
  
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
    "price": "$1430/month",
    "availableFrom": "${new Date().getFullYear()}-06-23",
    "availableTo": "${new Date().getFullYear()}-08-31",
    "rooms": 1,
    "bathrooms": 2,
    "amenities": ["Furnished", "Laundry on site", "Wheelchair accessible", "EV charging"],
    "contactMethod": "OTHER",
    "images": ["https://images.craigslist.org/00101_7OiKb0rfbC0_0t20CI_600x450.jpg"],
    "parking": true,
    "genderPreference": "Any",
    "postTime": "2025-05-13T18:17:13-0700",
    "postUrl": "${requiredFields.postUrl}",
    "intent": "OFFERING", 
    "source": "${requiredFields.sourceType || 'craigslist'}",
    "isSubleaseListing": true,
    "userId": "",
    "feedId": ""
  }
  
  **IMPORTANT**: For the 'source' field:
  - If 'isRednoteStructuredData' is true, use "rednote"
  - If 'isFacebookStructuredData' is true, use "facebook" 
  - Otherwise, use "${requiredFields.sourceType || 'craigslist'}"
  `;
}

export function generateNaturalLanguagePrompt(
  description: string,
  context: {
    sourceCityName?: string;
    currentISODateTime: string;
  }
): string {
  const today = new Date(context.currentISODateTime)
    .toISOString()
    .split("T")[0];
  const nextYearDate = new Date(context.currentISODateTime);
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const nextYearStr = nextYearDate.toISOString().split("T")[0];

  return `
  You are an advanced natural language processing AI. Your task is to extract structured information about a housing listing from a natural language description.

  **Input Description:**
  ${description}

  **Context:**
  * Current Date/Time: ${context.currentISODateTime}
  * Source City Context: ${context.sourceCityName || "Not provided"}

  **Extraction Instructions:**

  Create a JSON object with the following fields:

  1. **title (string, max 80 chars):**
     * Create a concise, factual title based on key attributes
     * Example: "2BR/1BA Apartment in Downtown Brooklyn"
     * If seeking, make it clear: "Seeking Studio in Astoria"

  2. **description (string, max 750 chars):**
     * Preserve the original tone and personality of the listing
     * Include key details like size, features, roommate preferences, lifestyle
     * Keep engaging language and friendly tone
     * Only remove PII (personal identifiable information like phone numbers, emails)

  3. **address (object):**
     * street (string): Extract specific street if clearly stated. Default: "Not specified"
     * city (string): Extract from description or use sourceCityName. Default: "Unknown City"
     * state (string): Extract state abbreviation (e.g., "NY", "CA"). Default: "N/A"
     * postalCode (string): Extract 5-digit postal code. Default: "00000"
     * country (string): Default: "USA"

  4. **price (string):**
     * Include the full price text (e.g., "$1000/month", "$50/day")
     * Keep "/month" or "/day" suffix
     * For ranges like "$1000-1200", use the lower value
     * Default: "N/A"

  5. **availableFrom (string, yyyy-MM-dd):**
     * Parse availability hints or text
     * Handle "now", relative dates (e.g., "next Monday"), specific dates
     * Default: "${today}"

  6. **availableTo (string, yyyy-MM-dd):**
     * Parse hints or text (e.g., "end of August", "3-month lease")
     * If lease duration given (e.g. "6 months"), calculate from availableFrom
     * Default: "${nextYearStr}"

  7. **rooms (integer):**
     * Number of bedrooms
     * Look for: "1 bedroom", "2BR", "studio", "private room", "single room", etc.
     * "Studio" or "private room" = 1
     * If listing says "room in X bedroom apartment", use 1 (for the room being offered)
     * If not explicitly mentioned, Default: 1

  8. **bathrooms (float):**
     * Number of bathrooms (e.g., 1, 1.5, 2)
     * Look for: "1 bathroom", "2 baths", "1.5BA", "shared bathroom", etc.
     * If not explicitly mentioned, Default: 1

  9. **amenities (array of strings):**
     * Array of factual amenities (e.g., "Furnished", "In-unit laundry", "Pet-friendly")
     * Normalize terms (e.g., "W/D in unit" -> "In-unit laundry")
     * Default: []

  10. **contactMethod (string enum):**
      * Best guess from: PHONE, EMAIL, TEXT, WHATSAPP, MESSENGER, OTHER
      * Default: "OTHER"

  11. **images (array of strings):**
      * Should be empty array for natural language input
      * Default: []

  12. **parking (boolean):**
      * True if parking clearly available/included
      * Default: false

  13. **genderPreference (string):**
      * E.g., "Female only", "Male only", "Any"
      * Default: "Any"

  14. **postTime (string, yyyy-MM-ddTHH:mm:ssZ):**
      * Use current time
      * Default: "${context.currentISODateTime}"

  15. **postUrl (string):**
      * Use "natural-language-input"

  16. **intent (string enum):**
      * "OFFERING" if offering housing
      * "LOOKING" if seeking housing/roommates
      * Default: "OFFERING"

  17. **source (string):**
      * This MUST be "MANUAL"

  18. **isSubleaseListing (boolean):**
      * This MUST be true for natural language input

  19. **Placeholder Fields (MUST be empty strings):**
      * casavaId: ""
      * sourceId: ""
      * userId: ""
      * feedId: ""

  **REQUIRED JSON OUTPUT FORMAT:**
  Return a single JSON object following this structure:
  {
    "casavaId": "",
    "sourceId": "",
    "title": "Example 2BR Apartment",
    "description": "Factual description...",
    "address": {
      "street": "123 Main St",
      "city": "New York",
      "state": "NY",
      "postalCode": "10001",
      "country": "USA"
    },
    "price": "$2000/month",
    "availableFrom": "${today}",
    "availableTo": "${nextYearStr}",
    "rooms": 2,
    "bathrooms": 1,
    "amenities": ["Furnished", "Wifi included"],
    "contactMethod": "EMAIL",
    "images": [],
    "parking": false,
    "genderPreference": "Any",
    "postTime": "${context.currentISODateTime}",
    "postUrl": "natural-language-input",
    "intent": "OFFERING",
    "source": "MANUAL",
    "isSubleaseListing": true,
    "userId": "",
    "feedId": ""
  }`;
}
