import { FacebookPost, ProcessedListing, Listing } from "@/types";
import nlp from "compromise";
import dates from "compromise-dates";
nlp.extend(dates);

// this is not very good rn since its regex
const priceRegex = /\$(\d{1,3}(,\d{3})*(\.\d+)?)/g;
const negotiableKeywords = ["negotiable", "flexible", "obo", "or best offer"];
const propertyTypes = [
  "apartment",
  "studio",
  "condo",
  "house",
  "townhouse",
  "room",
  "private room",
  "shared room",
];
const genderPreferences = [
  "female",
  "male",
  "women",
  "men",
  "any gender",
  "coed",
  "co-ed",
];
const amenitiesKeywords = {
  utilities: [
    "utilities included",
    "utilities",
    "water included",
    "electricity included",
    "gas included",
    "internet included",
  ],
  parking: [
    "parking",
    "garage",
    "covered parking",
    "street parking",
    "assigned parking",
  ],
};

export async function processFacebookPost(
  post: FacebookPost
): Promise<ProcessedListing> {
  try {
    const doc = nlp(post.text);

    const listing: Partial<Listing> = {
      id: post.id,
      post_url: post.url,
      user_name: post.user?.name,
      post_time: post.date,
      description: post.text,
      post_id: post.id,
    };

    if (post.attachments && post.attachments.length > 0) {
      console.log(
        `Multiple images detected: ${post.attachments.length} images`
      );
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

    // Extract price
    const priceMatches = post.text.match(priceRegex);
    if (priceMatches && priceMatches.length > 0) {
      const priceStr = priceMatches[0].replace("$", "").replace(",", "");
      listing.price = parseFloat(priceStr);

      // Check if price is negotiable
      listing.price_negotiable = negotiableKeywords.some((keyword) =>
        post.text.toLowerCase().includes(keyword)
      );
    } else {
      listing.price = "Price not specified";
    }

    // Extract property type
    for (const type of propertyTypes) {
      if (post.text.toLowerCase().includes(type)) {
        listing.property_type = type.charAt(0).toUpperCase() + type.slice(1);
        break;
      }
    }

    if (!listing.property_type) {
      listing.property_type = "Apartment"; // Default value
    }

    // Extract location
    const cityMatch = findCity(post.text);
    // PROBLEMATIC
    listing.location = cityMatch || "New York, NY"; // Default to NYC if no city found

    // Extract gender preference
    for (const gender of genderPreferences) {
      if (post.text.toLowerCase().includes(gender)) {
        listing.gender_preference =
          gender.charAt(0).toUpperCase() + gender.slice(1);
        break;
      }
    }

    const hasUtilitiesKeyword = amenitiesKeywords.utilities.some((keyword) =>
      post.text.toLowerCase().includes(keyword)
    );

    // Set as true/false instead of truthy value
    listing.utilities_included = hasUtilitiesKeyword === true;

    const hasParkingKeyword = amenitiesKeywords.parking.some((keyword) =>
      post.text.toLowerCase().includes(keyword)
    );

    // Set as true/false instead of truthy value
    listing.parking = hasParkingKeyword === true;

    // Extract bedrooms and bathrooms - using regex instead of compromise-numbers
    const bedroomMatch = post.text.match(/(\d+)\s*(?:bed|bedroom|br|bdrm)/i);
    if (bedroomMatch) {
      listing.bedrooms = parseInt(bedroomMatch[1], 10);
    }

    const bathroomMatch = post.text.match(
      /(\d+(?:\.\d+)?)\s*(?:bath|bathroom|ba|bth)/i
    );
    if (bathroomMatch) {
      listing.bathrooms = parseFloat(bathroomMatch[1]);
    }

    // Extract dates for availability
    const extractedDates = extractDates(doc);
    if (extractedDates.length >= 2) {
      listing.available_from = extractedDates[0];
      listing.available_until = extractedDates[1];
    } else if (extractedDates.length === 1) {
      listing.available_from = extractedDates[0];
      // Default to 3 months later for end date if only one date is found
      const endDate = new Date(extractedDates[0]);
      endDate.setMonth(endDate.getMonth() + 3);
      listing.available_until = endDate.toISOString().split("T")[0];
    } else {
      // No dates found, use current date and default duration
      const startDate = new Date();
      listing.available_from = startDate.toISOString().split("T")[0];
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + 3);
      listing.available_until = endDate.toISOString().split("T")[0];
    }

    // Extract contact info - look for emails or phone numbers
    const emailMatch = post.text.match(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
    );
    const phoneMatch = post.text.match(
      /(?:\+\d{1,2}\s)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/
    );

    if (emailMatch || phoneMatch) {
      listing.contact_info =
        (emailMatch ? emailMatch[0] : "") +
        (emailMatch && phoneMatch ? " / " : "") +
        (phoneMatch ? phoneMatch[0] : "");
    } else {
      listing.contact_info = "Contact via Facebook";
    }

    // Extract security deposit if mentioned
    const securityDepositMatch = post.text.match(
      /security\s+deposit\s*(?:is|:)?\s*\$?(\d+(?:,\d{3})*(?:\.\d+)?)/i
    );
    if (securityDepositMatch) {
      listing.security_deposit = `$${securityDepositMatch[1]}`;
    }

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

// Helper functions
function extractDates(doc: any): string[] {
  const dates: string[] = [];

  const datePhrases = doc.dates().json();
  for (const dateObj of datePhrases) {
    if (dateObj.dates && dateObj.dates.start) {
      // Convert to YYYY-MM-DD format
      const date = new Date(dateObj.dates.start);
      if (!isNaN(date.getTime())) {
        dates.push(date.toISOString().split("T")[0]);
      }
    }
  }

  return dates;
}

function findCity(text: string): string | null {
  const lowerText = text.toLowerCase();

  // Look for cities with neighborhood patterns
  const cityPatterns = [
    {
      city: "Seattle",
      keywords: [
        "seattle",
        "capitol hill",
        "university district",
        "ballard",
        "fremont",
        "green lake",
        "belltown",
        "northgate",
        "ravenna",
        "wallingford",
      ],
    },
    {
      city: "NYC",
      keywords: [
        "nyc",
        "new york",
        "brooklyn",
        "manhattan",
        "queens",
        "bronx",
        "staten island",
        "upper east side",
        "upper west side",
        "midtown",
        "east village",
        "west village",
        "harlem",
        "hudson yards",
      ],
    },
    {
      city: "SF",
      keywords: [
        "sf",
        "san francisco",
        "mission",
        "soma",
        "tenderloin",
        "north beach",
        "marina",
      ],
    },
    {
      city: "LA",
      keywords: [
        "la",
        "los angeles",
        "hollywood",
        "santa monica",
        "venice",
        "culver city",
      ],
    },
    {
      city: "Austin",
      keywords: ["austin", "downtown austin", "east austin", "south congress"],
    },
    { city: "Dallas", keywords: ["dallas", "uptown dallas", "deep ellum"] },
    {
      city: "Houston",
      keywords: ["houston", "montrose", "heights", "midtown houston"],
    },
    {
      city: "Pittsburgh",
      keywords: ["pittsburgh", "shadyside", "squirrel hill", "oakland"],
    },
    {
      city: "Boston",
      keywords: ["boston", "cambridge", "somerville", "allston", "brookline"],
    },
  ];

  for (const pattern of cityPatterns) {
    for (const keyword of pattern.keywords) {
      if (lowerText.includes(keyword)) {
        // Return with specific neighborhood if found
        if (
          keyword !== pattern.city.toLowerCase() &&
          keyword !== pattern.city.substring(0, 2).toLowerCase()
        ) {
          const firstLetter = keyword.charAt(0).toUpperCase();
          const neighborhood = firstLetter + keyword.slice(1);
          return `${neighborhood}, ${pattern.city}`;
        }
        return `${pattern.city}, ${getStateCode(pattern.city)}`;
      }
    }
  }

  return null;
}

function getStateCode(city: string): string {
  const cityToState: { [key: string]: string } = {
    Seattle: "WA",
    NYC: "NY",
    SF: "CA",
    LA: "CA",
    Austin: "TX",
    Dallas: "TX",
    Houston: "TX",
    Pittsburgh: "PA",
    Boston: "MA",
  };

  return cityToState[city] || "";
}
