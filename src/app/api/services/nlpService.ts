import {
  FacebookPost,
  ProcessedListing,
  Listing,
  ListingIntent,
} from "@/types";

/**
 * Process a Facebook post to extract listing information
 */
export async function processFacebookPost(
  post: FacebookPost
): Promise<ProcessedListing> {
  try {
    // Log the raw Facebook post for debugging
    console.log("Processing Facebook post:", JSON.stringify(post, null, 2));

    const listing: Partial<Listing> = {
      id: post.id,
      post_url: post.url,
      user_name: post.user?.name,
      post_time: post.date || post.time,
      description: post.text,
      post_id: post.id,
    };

    // Detect listing intent (looking vs offering)
    listing.intent = detectListingIntent(post.text);
    console.log(`Detected listing intent: ${listing.intent}`);

    // Process images
    if (post.attachments && post.attachments.length > 0) {
      console.log(`Post has ${post.attachments.length} attachments`);
      const imageUrls: string[] = [];

      for (const attachment of post.attachments) {
        if (attachment.photo_image && attachment.photo_image.uri) {
          let imageUrl = attachment.photo_image.uri;
          if (imageUrl && !imageUrl.startsWith("http")) {
            imageUrl = "https://" + imageUrl;
          }
          if (imageUrl) {
            imageUrls.push(imageUrl);
          }
        } else if (attachment.image && attachment.image.uri) {
          let imageUrl = attachment.image.uri;
          if (imageUrl && !imageUrl.startsWith("http")) {
            imageUrl = "https://" + imageUrl;
          }
          if (imageUrl) {
            imageUrls.push(imageUrl);
          }
        } else if (attachment.thumbnail) {
          let imageUrl = attachment.thumbnail;
          if (imageUrl && !imageUrl.startsWith("http")) {
            imageUrl = "https://" + imageUrl;
          }
          if (imageUrl) {
            imageUrls.push(imageUrl);
          }
        }
      }

      if (imageUrls.length > 0) {
        listing.image_url = imageUrls;
        listing.attachments = post.attachments;
      }
    }

    // Extract price with improved regular expression
    const priceInfo = extractPrice(post.text);
    listing.price = priceInfo.price;
    listing.price_negotiable = priceInfo.negotiable;

    // Extract property type
    listing.property_type = extractPropertyType(post.text, listing.intent);

    // Extract location with improved algorithm
    listing.location = extractLocation(post.text);

    // Extract gender preference
    listing.gender_preference = extractGenderPreference(post.text);

    // Extract utilities and parking with better context understanding
    const amenities = extractAmenities(post.text);
    listing.utilities_included = amenities.utilities;
    listing.parking = amenities.parking;

    // Extract bedrooms and bathrooms with improved patterns
    const roomInfo = extractRooms(post.text);
    if (roomInfo.bedrooms !== null) {
      listing.bedrooms = roomInfo.bedrooms;
    }
    if (roomInfo.bathrooms !== null) {
      listing.bathrooms = roomInfo.bathrooms;
    }

    // Extract dates for availability with better date parsing
    const dateInfo = extractDates(post.text);
    listing.available_from = dateInfo.startDate;
    listing.available_until = dateInfo.endDate;

    // Extract contact info
    listing.contact_info = extractContactInfo(post.text);

    // Extract security deposit
    listing.security_deposit = extractSecurityDeposit(post.text);

    // Log the processed listing for debugging
    console.log("Processed listing:", JSON.stringify(listing, null, 2));

    return {
      success: true,
      data: listing as Listing,
      rawText: post.text,
    };
  } catch (error) {
    console.error("Error processing post:", error);
    return {
      success: false,
      rawText: post.text,
      error:
        error instanceof Error
          ? error.message
          : "Unknown error processing post",
    };
  }
}

/**
 * Detect if the listing is someone looking for housing or offering housing
 * @param text The post text content
 * @returns The detected listing intent
 */
function detectListingIntent(text: string): ListingIntent {
  const lowerText = text.toLowerCase();

  // Looking indicators
  const lookingIndicators = [
    // ISO patterns
    /\b(?:iso|in search of|looking for|seeking|wanted|budget})\b/i,
    // Need patterns
    /\b(?:need|searching for|hunting for|trying to find|hoping to find)\b/i,
    // Inquiry patterns
    /\b(?:anyone (?:have|know)|does anyone|anybody (?:have|know)|any leads)\b/i,
    // First-person seeking patterns
    /\bi(?:'m| am)? (?:need|look|search|hunt|seek)ing\b/i,
    // Moving patterns
    /\b(?:moving to|relocating to|moving up|will be moving)\b/i,
  ];

  // Offering indicators
  const offeringIndicators = [
    // Available patterns
    /\b(?:available|for rent|for lease|for sublease|offering|up for grabs)\b/i,
    // Direct offering patterns
    /\b(?:i have|we have|there is) an? (?:apartment|room|studio|sublet|house|bedroom)\b/i,
    // Active renting patterns
    /\b(?:renting out|subleasing|leasing|subletting)\b/i,
    // Description patterns suggesting a listing
    /\b(?:furnished|utilities included|washer|dryer|hardwood|stainless steel)\b/i,
    // Photo references
    /\b(?:photos|pictures) of the (?:apartment|room|house|place|unit)\b/i,
  ];

  // Count indicator matches
  let lookingCount = 0;
  let offeringCount = 0;

  for (const pattern of lookingIndicators) {
    if (pattern.test(lowerText)) {
      lookingCount++;
    }
  }

  for (const pattern of offeringIndicators) {
    if (pattern.test(lowerText)) {
      offeringCount++;
    }
  }

  // Specific context phrases that strongly indicate looking
  const strongLookingPhrases = [
    "iso room",
    "iso apartment",
    "iso housing",
    "in search of room",
    "in search of apartment",
    "looking for a place",
    "need a place to stay",
    "i need a room",
  ];

  for (const phrase of strongLookingPhrases) {
    if (lowerText.includes(phrase)) {
      lookingCount += 2; // Add stronger weight
    }
  }

  // If price is mentioned at the beginning with a description following, likely offering
  if (/^\s*\$\d+/.test(lowerText)) {
    offeringCount += 2;
  }

  // Compare counts and return intent
  console.log(
    `Looking indicators: ${lookingCount}, Offering indicators: ${offeringCount}`
  );

  if (lookingCount > offeringCount) {
    return ListingIntent.LOOKING;
  } else if (offeringCount > lookingCount) {
    return ListingIntent.OFFERING;
  } else {
    // If tied, check for ISO at the start which is a strong indicator
    if (/^\s*iso\b/i.test(lowerText)) {
      return ListingIntent.LOOKING;
    }
    // Default to offering if we can't determine
    return ListingIntent.OFFERING;
  }
}

/**
 * Extract price and negotiability from text
 */
function extractPrice(text: string): {
  price: number | string;
  negotiable: boolean;
} {
  // More precise price regex that handles different formats
  const priceRegexes = [
    /\$(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:\/|\bper\b|\ba\b|\beach\b)?\s*(?:\bmonth\b|\bmo\b|\bmonthly\b)/i, // $X per month
    /(?:\brent\b|\bprice\b|\bcost\b)(?:\s*(?:is|:|\bat\b|\bof\b|\-))?\s*\$(\d+(?:,\d{3})*(?:\.\d+)?)/i, // rent is $X
    /\brent:\s*\$(\d+(?:,\d{3})*(?:\.\d+)?)/i, // Rent: $X format
    /\$(\d+(?:,\d{3})*(?:\.\d+)?)\b(?!\s*(?:deposit|fee|charge))/i, // $X (not followed by deposit/fee)
  ];

  const negotiableKeywords = [
    "negotiable",
    "flexible",
    "obo",
    "or best offer",
    "approximately",
    "around",
    "about",
    "~",
    "plus or minus",
    "+/-",
  ];

  // Try each price regex pattern
  for (const regex of priceRegexes) {
    const match = text.match(regex);
    if (match) {
      // Extract price from the appropriate capture group
      const priceStr = match[1];
      if (priceStr) {
        const price = parseFloat(priceStr.replace(/,/g, ""));
        if (!isNaN(price)) {
          // Check if price is negotiable
          const isNegotiable = negotiableKeywords.some((keyword) =>
            text.toLowerCase().includes(keyword)
          );
          return { price, negotiable: isNegotiable };
        }
      }
    }
  }

  // If no match found through regexes, try a simple number search after "$" symbol
  const simpleMatch = text.match(/\$(\d+(?:,\d{3})*(?:\.\d+)?)/);
  if (simpleMatch && simpleMatch[1]) {
    const price = parseFloat(simpleMatch[1].replace(/,/g, ""));
    if (!isNaN(price)) {
      return { price, negotiable: false };
    }
  }

  return { price: "Price not specified", negotiable: false };
}

/**
 * Extract property type with more comprehensive patterns
 * Modified to consider listing intent
 */
function extractPropertyType(
  text: string,
  intent: ListingIntent = ListingIntent.OFFERING
): string {
  const lowerText = text.toLowerCase();

  // Map of property type keywords and their canonical forms
  const propertyTypes = [
    {
      keywords: ["studio apartment", "studio apt", "studio"],
      type: "Studio Apartment",
    },
    {
      keywords: [
        "1 bedroom apartment",
        "1 bed apartment",
        "1 bedroom apt",
        "1 bed apt",
        "1br apartment",
        "1 br apartment",
      ],
      type: "1 Bedroom Apartment",
    },
    {
      keywords: [
        "2 bedroom apartment",
        "2 bed apartment",
        "2 bedroom apt",
        "2 bed apt",
        "2br apartment",
        "2 br apartment",
      ],
      type: "2 Bedroom Apartment",
    },
    {
      keywords: [
        "3 bedroom apartment",
        "3 bed apartment",
        "3 bedroom apt",
        "3 bed apt",
        "3br apartment",
        "3 br apartment",
      ],
      type: "3 Bedroom Apartment",
    },
    {
      keywords: [
        "private room",
        "single room",
        "bedroom for rent",
        "room for rent",
      ],
      type: "Private Room",
    },
    { keywords: ["shared room", "room share"], type: "Shared Room" },
    { keywords: ["townhouse", "town house", "townhome"], type: "Townhouse" },
    { keywords: ["condo", "condominium"], type: "Condo" },
    { keywords: ["house"], type: "House" },
    { keywords: ["sublet", "sublease"], type: "Sublet" },
    { keywords: ["apartment", "apt", "flat"], type: "Apartment" },
  ];

  // First check for explicit mentions
  for (const { keywords, type } of propertyTypes) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        // If looking, append "Wanted"
        if (intent === ListingIntent.LOOKING) {
          if (type === "Private Room" || type === "Shared Room") {
            return "Room Wanted";
          }
          return type + " Wanted";
        }
        return type;
      }
    }
  }

  // Check for ISO (In Search Of) patterns
  if (lowerText.match(/\b(iso|in search of|looking for|seeking|wanted)\b/i)) {
    if (lowerText.includes("room")) {
      return "Room Wanted";
    }
    if (lowerText.includes("apartment") || lowerText.includes("apt")) {
      return "Apartment Wanted";
    }
    if (lowerText.includes("sublet") || lowerText.includes("sublease")) {
      return "Sublet Wanted";
    }
    return "Housing Wanted";
  }

  // Default based on intent
  return intent === ListingIntent.LOOKING ? "Housing Wanted" : "Apartment";
}

/**
 * Extract location with better city/neighborhood recognition
 */
function extractLocation(text: string): string {
  const lowerText = text.toLowerCase();

  // City patterns with neighborhoods
  const cityPatterns = [
    {
      city: "New York",
      state: "NY",
      aliases: [
        "nyc",
        "new york city",
        "ny",
        "manhattan",
        "brooklyn",
        "queens",
        "bronx",
        "staten island",
      ],
      neighborhoods: [
        "upper east side",
        "upper west side",
        "midtown",
        "downtown",
        "east village",
        "west village",
        "chelsea",
        "gramercy",
        "soho",
        "tribeca",
        "harlem",
        "williamsburg",
        "greenpoint",
        "bushwick",
        "dumbo",
        "park slope",
        "fort greene",
        "astoria",
        "long island city",
        "lic",
        "flushing",
      ],
    },
    {
      city: "Seattle",
      state: "WA",
      aliases: ["seattle", "sea"],
      neighborhoods: [
        "capitol hill",
        "university district",
        "u district",
        "ballard",
        "fremont",
        "green lake",
        "belltown",
        "northgate",
        "ravenna",
        "wallingford",
        "queen anne",
        "south lake union",
        "slu",
        "pioneer square",
      ],
    },
    {
      city: "San Francisco",
      state: "CA",
      aliases: ["sf", "san francisco", "san fran"],
      neighborhoods: [
        "mission",
        "soma",
        "tenderloin",
        "north beach",
        "marina",
        "hayes valley",
        "castro",
        "noe valley",
        "dogpatch",
        "haight",
        "richmond",
        "sunset",
      ],
    },
    {
      city: "Los Angeles",
      state: "CA",
      aliases: ["la", "los angeles", "l.a."],
      neighborhoods: [
        "hollywood",
        "santa monica",
        "venice",
        "culver city",
        "koreatown",
        "downtown",
        "dtla",
        "silver lake",
        "echo park",
        "los feliz",
        "westwood",
      ],
    },
    {
      city: "Austin",
      state: "TX",
      aliases: ["austin", "atx"],
      neighborhoods: [
        "downtown austin",
        "east austin",
        "south congress",
        "soco",
        "north loop",
        "hyde park",
        "mueller",
        "zilker",
        "west campus",
        "riverside",
      ],
    },
    {
      city: "Boston",
      state: "MA",
      aliases: ["boston", "bos"],
      neighborhoods: [
        "cambridge",
        "somerville",
        "allston",
        "brookline",
        "back bay",
        "beacon hill",
        "north end",
        "south end",
        "brighton",
        "fenway",
      ],
    },
    {
      city: "Pittsburgh",
      state: "PA",
      aliases: ["pittsburgh", "pitt", "pgh"],
      neighborhoods: [
        "shadyside",
        "squirrel hill",
        "oakland",
        "east liberty",
        "bloomfield",
        "south side",
        "strip district",
        "lawrenceville",
        "southside",
      ],
    },
  ];

  // First check for specific neighborhood mentions
  for (const cityData of cityPatterns) {
    for (const neighborhood of cityData.neighborhoods) {
      if (lowerText.includes(neighborhood)) {
        const formattedNeighborhood = neighborhood
          .split(" ")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ");
        return `${formattedNeighborhood}, ${cityData.city}, ${cityData.state}`;
      }
    }

    // Then check for city aliases
    for (const alias of cityData.aliases) {
      const pattern = new RegExp(`\\b${alias}\\b`, "i");
      if (pattern.test(lowerText)) {
        return `${cityData.city}, ${cityData.state}`;
      }
    }
  }

  // Look for ZIP codes as a fallback
  const zipMatch = text.match(/\b\d{5}(?:-\d{4})?\b/);
  if (zipMatch) {
    return `Area code: ${zipMatch[0]}`;
  }

  // Default to unknown location
  return "Location not specified";
}

/**
 * Extract gender preferences with better contextual understanding
 */
function extractGenderPreference(text: string): string {
  const lowerText = text.toLowerCase();

  // Specific gender preference phrases
  const malePatterns = [
    /\b(?:males?|men|guys|boys|male roommate|male preferred|man only)\b/i,
    /\bpref(?:er|erred|erence)?(?:\s+for)?\s+(?:males?|men|guys)\b/i,
  ];

  const femalePatterns = [
    /\b(?:females?|women|ladies|girls|female roommate|female preferred|woman only)\b/i,
    /\bpref(?:er|erred|erence)?(?:\s+for)?\s+(?:females?|women|ladies)\b/i,
  ];

  const neutralPatterns = [
    /\b(?:all genders|any gender|gender neutral|non-binary friendly|lgbtq\+? friendly|queer friendly)\b/i,
    /\bgender(?:\s+is)?\s+(?:not important|doesn't matter|neutral)\b/i,
  ];

  // Check for context around gender mentions to avoid false positives
  // like "I am a female looking for housing" vs "female roommates only"
  const lookingForIndex = lowerText.indexOf("looking for");
  const iAmIndex = lowerText.indexOf("i am");

  // Check for specific gender requirements
  for (const pattern of malePatterns) {
    if (pattern.test(lowerText)) {
      const matchIndex = lowerText.search(pattern);
      // Make sure this is a requirement, not self-description
      if (
        (lookingForIndex === -1 || matchIndex < lookingForIndex) &&
        (iAmIndex === -1 || matchIndex < iAmIndex || matchIndex > iAmIndex + 20)
      ) {
        return "Male preferred";
      }
    }
  }

  for (const pattern of femalePatterns) {
    if (pattern.test(lowerText)) {
      const matchIndex = lowerText.search(pattern);
      // Make sure this is a requirement, not self-description
      if (
        (lookingForIndex === -1 || matchIndex < lookingForIndex) &&
        (iAmIndex === -1 || matchIndex < iAmIndex || matchIndex > iAmIndex + 20)
      ) {
        return "Female preferred";
      }
    }
  }

  for (const pattern of neutralPatterns) {
    if (pattern.test(lowerText)) {
      return "All genders welcome";
    }
  }

  // Check for LGBTQ+ friendliness specifically
  if (/\b(?:lgbtq\+?|queer|gay|lesbian|trans)\s+friendly\b/i.test(lowerText)) {
    return "LGBTQ+ friendly";
  }

  return "Not specified";
}

/**
 * Extract utilities and parking information
 */
function extractAmenities(text: string): {
  utilities: boolean | string;
  parking: boolean | string;
} {
  const lowerText = text.toLowerCase();

  // Utilities patterns
  const utilitiesIncludedPatterns = [
    /\b(?:utilities|electric|gas|water|internet|wifi|wi-fi|cable)(?:\s+(?:are|is))?\s+included\b/i,
    /\binclude(?:s|d)?\s+(?:all\s+)?(?:utilities|electric|gas|water|internet|wifi|wi-fi|cable)\b/i,
    /\butilities\s+(?:all\s+)?paid\b/i,
    /\b(?:utilities|bills)\s+covered\b/i,
  ];

  const utilitiesNotIncludedPatterns = [
    /\butilities\s+(?:are\s+)?not\s+included\b/i,
    /\b(?:pay|split)\s+(?:your|own|separate)\s+utilities\b/i,
    /\butilities\s+(?:extra|additional|separate)\b/i,
  ];

  // Parking patterns
  const parkingAvailablePatterns = [
    /\b(?:parking|garage|driveway)\s+(?:available|included|spot|space)\b/i,
    /\b(?:free|reserved|assigned|dedicated|on[\s-]site)\s+parking\b/i,
    /\binclude(?:s|d)?\s+parking\b/i,
  ];

  const parkingNotAvailablePatterns = [
    /\bno\s+(?:parking|garage|driveway)\b/i,
    /\bparking\s+(?:not available|not included|extra|additional|separate)\b/i,
    /\bstreet\s+parking\s+only\b/i,
  ];

  // Check for specific utilities mentioned
  let specificUtilities = [];
  const utilityTypes = [
    "electricity",
    "electric",
    "water",
    "gas",
    "heat",
    "internet",
    "wifi",
    "cable",
  ];

  for (const utility of utilityTypes) {
    if (new RegExp(`\\b${utility}\\s+included\\b`, "i").test(lowerText)) {
      specificUtilities.push(utility);
    }
  }

  // Check for parking
  let parking: boolean | string = false;
  for (const pattern of parkingAvailablePatterns) {
    if (pattern.test(lowerText)) {
      parking = true;
      break;
    }
  }

  for (const pattern of parkingNotAvailablePatterns) {
    if (pattern.test(lowerText)) {
      parking = false;
      break;
    }
  }

  // Check for utilities
  let utilities: boolean | string = false;
  for (const pattern of utilitiesIncludedPatterns) {
    if (pattern.test(lowerText)) {
      utilities = true;
      break;
    }
  }

  for (const pattern of utilitiesNotIncludedPatterns) {
    if (pattern.test(lowerText)) {
      utilities = false;
      break;
    }
  }

  // If we found specific utilities, create a descriptive string
  if (specificUtilities.length > 0) {
    utilities = `Includes: ${specificUtilities.join(", ")}`;
  }

  return { utilities, parking };
}

/**
 * Extract room information (bedrooms and bathrooms)
 */
function extractRooms(text: string): {
  bedrooms: number | null;
  bathrooms: number | null;
} {
  const lowerText = text.toLowerCase();

  // More comprehensive bedroom patterns
  const bedroomPatterns = [
    /\b(\d+)[\s-](?:bed|bedroom|br|bdrm|bd)s?\b/i,
    /\b(\d+)[\s-](?:bed|bedroom|br|bdrm|bd)room/i,
    /\b(\d+)[\s\/](\d+)\b/, // Common X/Y format where X is often bedrooms
  ];

  // More comprehensive bathroom patterns
  const bathroomPatterns = [
    /\b(\d+(?:\.\d+)?)[\s-](?:bath|bathroom|ba|bth)s?\b/i,
    /\b(\d+(?:\.\d+)?)[\s-](?:bath|bathroom|ba|bth)room/i,
    /\b(\d+)[\s\/](\d+(?:\.\d+)?)\b/, // Common X/Y format where Y is often bathrooms
  ];

  // Initialize results
  let bedrooms = null;
  let bathrooms = null;

  // Check for explicit bedroom mentions
  for (const pattern of bedroomPatterns) {
    const match = lowerText.match(pattern);
    if (match) {
      // For X/Y pattern, make sure we're not getting bathrooms
      if (pattern.toString().includes("\\s\\/\\s")) {
        // This is likely a X bed/Y bath pattern
        bedrooms = parseInt(match[1]);
        break;
      } else {
        bedrooms = parseInt(match[1]);
        break;
      }
    }
  }

  // Check for explicit bathroom mentions
  for (const pattern of bathroomPatterns) {
    const match = lowerText.match(pattern);
    if (match) {
      if (pattern.toString().includes("\\s\\/\\s")) {
        // This is likely a X bed/Y bath pattern
        if (match[2] && !isNaN(parseFloat(match[2]))) {
          bathrooms = parseFloat(match[2]);
          break;
        }
      } else {
        bathrooms = parseFloat(match[1]);
        break;
      }
    }
  }

  // Special case for "studio" which implies 0-1 bedrooms
  if (bedrooms === null && /\bstudio\b/i.test(lowerText)) {
    bedrooms = 0;
  }

  return { bedrooms, bathrooms };
}

/**
 * Extract dates for availability with improved date parsing
 */
function extractDates(text: string): { startDate: string; endDate: string } {
  const lowerText = text.toLowerCase();

  // Date format patterns
  const datePatterns = [
    // MM/DD/YYYY or MM/DD/YY
    /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g,
    // Month DD, YYYY or Month DD YYYY
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[.,\s]+(\d{1,2})(?:st|nd|rd|th)?[.,\s]+(\d{4})\b/gi,
    // DD Month YYYY
    /\b(\d{1,2})(?:st|nd|rd|th)?[.,\s]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[.,\s]+(\d{4})\b/gi,
    // Month DD
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[.,\s]+(\d{1,2})(?:st|nd|rd|th)?\b/gi,
    // Month YYYY (less precise)
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[.,\s]+(\d{4})\b/gi,
  ];

  // Check for contextual date phrases
  const availableFromPatterns = [
    /\b(?:available|available\s+from|move(?:-|\s+)in|start(?:ing|s)?|beginning|from)\s+(?:on|in|at|date)?[\s:]*(.*?)(?=\.|,|to|\band\b|until|through|$)/i,
    /\bstart(?:ing|s)?\s+(?:date|on|from)?[\s:]*(.*?)(?=\.|,|to|\band\b|until|through|$)/i,
  ];

  const availableUntilPatterns = [
    /\b(?:until|through|to|til|till|end(?:ing|s)?(?:\s+on)?)\s+(.*?)(?=\.|,|and|or|available|$)/i,
    /\b(?:available\s+)?(?:through|until|to)\s+(.*?)(?=\.|,|and|or|available|$)/i,
  ];

  let dates: Date[] = [];
  let startDateContext: Date | null = null;
  let endDateContext: Date | null = null;

  // Extract dates from various formats
  for (const pattern of datePatterns) {
    let match;
    pattern.lastIndex = 0; // Reset regex state

    while ((match = pattern.exec(text)) !== null) {
      // Parse the matched date
      const parsedDate = parseMatchToDate(match);
      if (parsedDate && isValidDate(parsedDate)) {
        dates.push(parsedDate);
      }
    }
  }

  // Look for contextual clues about start date
  for (const pattern of availableFromPatterns) {
    const match = lowerText.match(pattern);
    if (match && match[1]) {
      // Look for a date in the context after "available from"
      const contextText = match[1].trim();
      const contextDate = extractDateFromContext(contextText, text);

      if (contextDate) {
        startDateContext = contextDate;
        break;
      }
    }
  }

  // Look for contextual clues about end date
  for (const pattern of availableUntilPatterns) {
    const match = lowerText.match(pattern);
    if (match && match[1]) {
      // Look for a date in the context after "until"
      const contextText = match[1].trim();
      const contextDate = extractDateFromContext(contextText, text);

      if (contextDate) {
        endDateContext = contextDate;
        break;
      }
    }
  }

  // If we have context dates, prioritize them
  if (startDateContext && endDateContext) {
    return {
      startDate: formatDate(startDateContext),
      endDate: formatDate(endDateContext),
    };
  }

  // If we have multiple dates without context, assume the earliest is start and latest is end
  if (dates.length >= 2) {
    dates.sort((a, b) => a.getTime() - b.getTime());
    return {
      startDate: formatDate(dates[0]),
      endDate: formatDate(dates[dates.length - 1]),
    };
  }

  // If we only have one date with context
  if (startDateContext) {
    const endDate = new Date(startDateContext);
    endDate.setMonth(endDate.getMonth() + 6); // Default to 6 months from start
    return {
      startDate: formatDate(startDateContext),
      endDate: formatDate(endDate),
    };
  }

  if (endDateContext) {
    const startDate = new Date(endDateContext);
    startDate.setMonth(startDate.getMonth() - 6); // Default to 6 months before end
    return {
      startDate: formatDate(startDate),
      endDate: formatDate(endDateContext),
    };
  }

  // If we have just one date without context, assume it's the start date
  if (dates.length === 1) {
    const endDate = new Date(dates[0]);
    endDate.setMonth(endDate.getMonth() + 6); // Default to 6 months from the only date
    return {
      startDate: formatDate(dates[0]),
      endDate: formatDate(endDate),
    };
  }

  // Default: current date to 6 months later
  const now = new Date();
  const sixMonthsLater = new Date();
  sixMonthsLater.setMonth(now.getMonth() + 6);

  return {
    startDate: formatDate(now),
    endDate: formatDate(sixMonthsLater),
  };
}

/**
 * Extract contact information
 */
function extractContactInfo(text: string): string {
  // Email pattern
  const emailMatch = text.match(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/
  );

  // Phone pattern - handles various formats
  const phoneMatch = text.match(
    /\b(?:\+\d{1,2}\s?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}\b/
  );

  // Social media handles
  const instagramMatch = text.match(
    /\b(?:insta|instagram|ig)[\s:]+@?([A-Za-z0-9._]{1,30})\b/i
  );
  const snapchatMatch = text.match(
    /\b(?:snap|snapchat|sc)[\s:]+@?([A-Za-z0-9._]{1,30})\b/i
  );

  // Combine all contact info
  const contactElements = [];

  if (emailMatch) {
    contactElements.push(emailMatch[0]);
  }

  if (phoneMatch) {
    contactElements.push(phoneMatch[0]);
  }

  if (instagramMatch) {
    contactElements.push(`Instagram: ${instagramMatch[1]}`);
  }

  if (snapchatMatch) {
    contactElements.push(`Snapchat: ${snapchatMatch[1]}`);
  }

  return contactElements.length > 0
    ? contactElements.join(" / ")
    : "Contact via Facebook";
}

/**
 * Extract security deposit information
 */
function extractSecurityDeposit(text: string): string {
  const lowerText = text.toLowerCase();

  // Security deposit patterns
  const depositPatterns = [
    /\b(?:security\s+deposit|deposit)[\s:]*\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?)/i,
    /\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s+(?:security\s+deposit|deposit)\b/i,
    /\bdeposit[\s:]*\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?)/i,
  ];

  // Check all patterns
  for (const pattern of depositPatterns) {
    const match = lowerText.match(pattern);
    if (match && match[1]) {
      return `${match[1]}`;
    }
  }

  // Check for "X month(s) deposit" pattern
  const monthsDepositMatch = lowerText.match(
    /(\d+)[\s-]month(?:s'?)?\s+(?:security\s+)?deposit/i
  );
  if (monthsDepositMatch) {
    return `${monthsDepositMatch[1]} month's rent`;
  }

  // Check for "first and last month" pattern
  if (
    /\b(?:first\s+and\s+last|last\s+and\s+first)(?:\s+month(?:'s)?(?:\s+rent)?)\b/i.test(
      lowerText
    )
  ) {
    return "First and last month's rent";
  }

  // Check for "no deposit" pattern
  if (/\bno\s+(?:security\s+)?deposit\b/i.test(lowerText)) {
    return "No deposit required";
  }

  return "Not specified";
}

/**
 * Helper function to parse date match to Date object
 */
function parseMatchToDate(match: RegExpExecArray): Date | null {
  try {
    // Handle different date formats
    if (match[0].includes("/")) {
      // MM/DD/YYYY or MM/DD/YY
      const parts = match[0].split("/");
      const month = parseInt(parts[0]) - 1; // JS months are 0-indexed
      const day = parseInt(parts[1]);
      let year = parseInt(parts[2]);

      // Handle 2-digit years
      if (year < 100) {
        year += year < 50 ? 2000 : 1900;
      }

      return new Date(year, month, day);
    } else {
      // Handle text month formats
      const monthNames = [
        "january",
        "february",
        "march",
        "april",
        "may",
        "june",
        "july",
        "august",
        "september",
        "october",
        "november",
        "december",
      ];

      // Find the month in the match
      let month = -1;
      let day = -1;
      let year = -1;

      for (let i = 1; i < match.length; i++) {
        if (!match[i]) continue;

        const value = match[i].toLowerCase();

        // Check if it's a month name
        const monthIndex = monthNames.findIndex((m) =>
          value.startsWith(m.substring(0, 3))
        );
        if (monthIndex !== -1) {
          month = monthIndex;
          continue;
        }

        // Check if it's a number
        const num = parseInt(value);
        if (!isNaN(num)) {
          if (num > 31) {
            year = num; // Likely a year
          } else {
            day = num; // Likely a day
          }
        }
      }

      // If we have enough information, create a date
      if (month !== -1 && day !== -1) {
        const currentYear = new Date().getFullYear();
        return new Date(year !== -1 ? year : currentYear, month, day);
      }

      // Handle month-only dates (assume 1st of month)
      if (month !== -1 && day === -1) {
        const currentYear = new Date().getFullYear();
        return new Date(year !== -1 ? year : currentYear, month, 1);
      }
    }
  } catch (e) {
    console.error("Error parsing date match:", e);
  }

  return null;
}

/**
 * Extract a date from contextual text
 */
function extractDateFromContext(
  context: string,
  fullText: string
): Date | null {
  // Try to parse the context directly as a date
  const contextDate = new Date(context);
  if (isValidDate(contextDate)) {
    return contextDate;
  }

  // Check for month names
  const monthPattern =
    /(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/i;
  const monthMatch = context.match(monthPattern);

  if (monthMatch) {
    const monthNames = [
      "jan",
      "feb",
      "mar",
      "apr",
      "may",
      "jun",
      "jul",
      "aug",
      "sep",
      "oct",
      "nov",
      "dec",
    ];

    const monthIndex = monthNames.findIndex((m) =>
      monthMatch[1].toLowerCase().startsWith(m)
    );

    if (monthIndex !== -1) {
      // Look for a day number near the month
      const dayMatch = context.match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/);
      const day = dayMatch ? parseInt(dayMatch[1]) : 1;

      // Look for a year near the month
      const yearMatch = context.match(/\b(20\d{2})\b/);
      const year = yearMatch
        ? parseInt(yearMatch[1])
        : new Date().getFullYear();

      return new Date(year, monthIndex, day);
    }
  }

  // Special cases for relative dates
  const lowerContext = context.toLowerCase();
  const currentDate = new Date();

  if (/\b(?:now|immediately|right away|asap|today)\b/.test(lowerContext)) {
    return currentDate;
  }

  if (/\btomorrow\b/.test(lowerContext)) {
    const tomorrow = new Date(currentDate);
    tomorrow.setDate(currentDate.getDate() + 1);
    return tomorrow;
  }

  if (/\bnext week\b/.test(lowerContext)) {
    const nextWeek = new Date(currentDate);
    nextWeek.setDate(currentDate.getDate() + 7);
    return nextWeek;
  }

  if (/\bnext month\b/.test(lowerContext)) {
    const nextMonth = new Date(currentDate);
    nextMonth.setMonth(currentDate.getMonth() + 1);
    return nextMonth;
  }

  return null;
}

/**
 * Check if a date is valid
 */
function isValidDate(date: Date): boolean {
  return date instanceof Date && !isNaN(date.getTime());
}

/**
 * Format date as YYYY-MM-DD
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}
