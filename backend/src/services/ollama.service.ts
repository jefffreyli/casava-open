import { StandardizedListing } from "../types/listing.types";
import logger from "../utils/logger";
import axios from "axios";
import { z } from "zod";

const OLLAMA_API_URL =
  process.env.OLLAMA_API_URL || "http://localhost:11434/api/generate";

// Updated schema to match what we'll actually use
const standardizedListingSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  price: z.number(),
  availableFrom: z.string(),
  availableTo: z.string(),
  rooms: z.number(),
  bathrooms: z.number(),
  amenities: z.array(z.string()),
  utilities: z.boolean(),
  contactMethod: z.string().optional(),
  location: z.string(),
  url: z.string().optional(),
  images: z.array(z.string()).optional()
});

/**
 * Process a listing with Ollama
 * @param raw - The raw listing data returned by the scraper endpoint (JSON)
 * @returns The standardized listing
 */
export async function processListingWithOllama(
  raw: any
): Promise<StandardizedListing> {
  logger.info("Starting Ollama processing for single listing");
  try {
    const prompt = generateOllamaPrompt(raw);
    logger.debug("Generated Ollama prompt");

    logger.info("Sending request to Ollama API...");
    const response = await axios.post(OLLAMA_API_URL, {
      model: "llama3.2:latest",
      prompt,
      stream: false,
    });

    if (response.data.error) {
      logger.error(`Ollama API error: ${response.data.error}`);
      throw new Error(`Ollama API error: ${response.data.error}`);
    }

    const responseText = response.data.response || response.data.text;
    logger.debug("Received response from Ollama API");

    try {
      const transformedData = JSON.parse(responseText);
      logger.info("Successfully parsed and transformed listing data");
      return transformedData;
    } catch (parseError: unknown) {
      logger.error("Failed to parse Ollama response:", responseText);
      const errorMessage =
        parseError instanceof Error ? parseError.message : "Unknown error";
      throw new Error(
        `Failed to parse Ollama response as JSON: ${errorMessage}`
      );
    }
  } catch (error) {
    logger.error("Failed to process listing with Ollama", error);
    console.error("Error details:", error);
    // Fallback handling
    const fallbackListing = createFallbackListing(raw);
    
    // Log the fallback listing
    console.log("===== ERROR FALLBACK LISTING =====");
    console.log(JSON.stringify(fallbackListing, null, 2));
    console.log("===== ERROR FALLBACK LISTING END =====");
    
    return fallbackListing;
  }
}

// Fallback function to create a standardized listing when LLM processing fails
function createFallbackListing(raw: any): StandardizedListing {
  // Extract price as number
  let price = 0;
  if (typeof raw.price === 'string') {
    const priceMatch = raw.price.match(/\d+/);
    if (priceMatch) {
      price = parseInt(priceMatch[0]);
    }
  } else if (typeof raw.price === 'number') {
    price = raw.price;
  }

  // Check for utilities included in description
  const utilitiesIncluded = /utilit(y|ies)\s+included|all\s+utilit/i.test(raw.description || "");
  
  // Extract bedrooms and bathrooms
  let rooms = raw.bedrooms || 1;
  let bathrooms = raw.bathrooms || 1;
  
  // Create amenities array
  const amenities: string[] = [];
  if (raw.utilities_included) amenities.push("utilities included");
  if (raw.parking) amenities.push("parking");
  
  // Generate description
  let description = raw.description || "No description provided";
  description = description.replace(/\*+/g, ' ').trim();
  
  // Handle dates
  const now = new Date();
  const sixMonthsLater = new Date(now);
  sixMonthsLater.setMonth(now.getMonth() + 6);
  
  const availableFrom = raw.available_from || now.toISOString().split('T')[0];
  const availableTo = raw.available_until || sixMonthsLater.toISOString().split('T')[0];
  
  return {
    id: raw.id || raw.external_id || "unknown",
    title: raw.title || "Rental listing",
    description,
    price,
    availableFrom,
    availableTo,
    rooms,
    bathrooms,
    amenities,
    utilities: utilitiesIncluded,
    contactMethod: "Not specified",
    location: raw.location || "Not specified",
    url: raw.post_url || raw.url || "Not specified",
    images: Array.isArray(raw.image_url) ? raw.image_url : 
           (typeof raw.image_url === 'string' ? [raw.image_url] : [])
  };
}

/**
 * Generate a prompt for the Ollama API to standardize a listing
 * @param raw - The raw listing data returned by the scraper endpoint (JSON)
 * @returns The prompt for the Ollama API
 */
function generateOllamaPrompt(raw: any): string {
  // Pre-process the raw data to improve parsing
  let preprocessed = { ...raw };
  
  // Extract clean price (if it's a string with $ sign)
  if (typeof preprocessed.price === 'string' && preprocessed.price.includes('$')) {
    preprocessed.price = preprocessed.price.replace(/\$|\s|,/g, '');
  }
  
  // Clean up description with asterisks
  if (typeof preprocessed.description === 'string') {
    preprocessed.description = preprocessed.description.replace(/\*+/g, ' ').trim();
  }
  
  // Extract location from title if available
  if (typeof preprocessed.title === 'string' && preprocessed.title.includes('(') && preprocessed.title.includes(')')) {
    const locationMatch = preprocessed.title.match(/\((.*?)\)/);
    if (locationMatch && locationMatch[1] && !preprocessed.location) {
      preprocessed.location = locationMatch[1];
    }
    
    // Clean up title by removing the location part
    preprocessed.title = preprocessed.title.replace(/\s*\(.*?\)\s*/, '').trim();
  }
  
  return `
Extract and transform the following sublet listing information from the raw json data:

${JSON.stringify(preprocessed, null, 2)}

Please transform this raw json data into a standardized listing by following these EXACT instructions:

1. PRICE: Extract the price as a NUMBER without the $ sign or commas. For example, convert "$1,200" to 1200.

2. DATES: For availableFrom and availableTo fields:
   - If explicit dates exist, format them as YYYY-MM-DD
   - If listing mentions "Available now", use today's date for availableFrom
   - If no end date is specified, set availableTo to 6 months from the start date

3. UTILITIES: Check both the description and any fields for mentions of utilities:
   - Set utilities to true if terms like "utilities included", "all utilities", etc. appear
   - Set to false if explicitly mentioned utilities are not included
   - Default to false if not specified

4. ROOMS/BATHROOMS: Extract exact numbers when available:
   - Look for patterns like "2br", "2 bed", "2 bedroom", "2 bath", "2ba", etc.
   - Set to 1 for single room rentals if not specified otherwise

5. DESCRIPTION: Create a clean, factual description that:
   - Removes special characters like asterisks (*)
   - Preserves important factual details about the property
   - Avoids copying creative expressions
   - Mentions key amenities mentioned in the listing

If there is no information about a field, use these default values:
- For numeric fields (price, rooms, bathrooms): 0
- For string fields: "Not specified"
- For boolean fields: false
- For date fields: Use current date for availableFrom and 6 months later for availableTo
- For array fields: Empty array

Return ONLY a valid JSON object with this EXACT structure:
{
  "id": "string or listing ID from source",
  "title": "Clean, concise title",
  "description": "Factual description of the property",
  "price": number,
  "availableFrom": "YYYY-MM-DD",
  "availableTo": "YYYY-MM-DD",
  "rooms": number,
  "bathrooms": number,
  "amenities": ["array", "of", "amenities"],
  "utilities": boolean,
  "contactMethod": "string",
  "location": "string",
  "url": "string",
  "images": ["array", "of", "image", "urls"]
}

CRITICAL: Return ONLY the JSON object. No explanations, no code blocks, no markdown. The response must be a valid JSON object that can be parsed directly with JSON.parse().
`;
}

/**
 * Process multiple listings in batch with Ollama
 * @param rawListings - Array of raw listing data
 * @param batchSize - Number of listings to process in each batch (default: 5)
 * @returns Array of standardized listings
 */
export async function processListingsBatchWithOllama(
  rawListings: any[],
  batchSize: number = 5
): Promise<StandardizedListing[]> {
  logger.info(
    `Starting batch processing of ${rawListings.length} listings with batch size ${batchSize}`
  );
  const standardizedListings: StandardizedListing[] = [];

  // Process listings in batches
  for (let i = 0; i < rawListings.length; i += batchSize) {
    const batch = rawListings.slice(i, i + batchSize);
    logger.info(
      `Processing batch ${i / batchSize + 1} of ${Math.ceil(
        rawListings.length / batchSize
      )}`
    );

    const batchPrompts = batch.map((listing) => generateOllamaPrompt(listing));
    logger.debug(`Generated prompts for batch ${i / batchSize + 1}`);

    try {
      // Process each batch in parallel
      logger.info(
        `Sending ${batch.length} requests to Ollama API in parallel...`
      );
      const batchResponses = await Promise.all(
        batchPrompts.map((prompt) =>
          axios.post(OLLAMA_API_URL, {
            model: "llama3.2:latest",
            prompt,
            stream: false,
          })
        )
      );
      logger.info(`Received responses for batch ${i / batchSize + 1}`);

      // Process responses
      for (const response of batchResponses) {
        if (response.data.error) {
          logger.error(`Ollama API error in batch: ${response.data.error}`);
          continue;
        }

        const responseText = response.data.response || response.data.text;
        try {
          const transformedData = JSON.parse(responseText);
          standardizedListings.push(transformedData);
          logger.debug("Successfully processed and added listing to results");
        } catch (parseError: unknown) {
          logger.error(
            "Failed to parse Ollama response in batch:",
            responseText
          );
          continue;
        }
      }
      logger.info(`Successfully processed batch ${i / batchSize + 1}`);
    } catch (error) {
      logger.error(
        `Error processing batch ${i / batchSize + 1} with Ollama:`,
        error
      );
      continue;
    }
  }

  logger.info(
    `Completed batch processing. Successfully processed ${standardizedListings.length} out of ${rawListings.length} listings`
  );
  return standardizedListings;
}

/**
 * Generate a prompt for the Ollama API to standardize a listing
 * @param raw - The raw listing data returned by the scraper endpoint (JSON)
 * @returns The prompt for the Ollama API
 */
function generateOllamaPrompt(raw: any): string {
  return `
You are a data standardization expert. Your task is to extract and transform raw sublet listing data into a standardized format.

Raw data:
${JSON.stringify(raw, null, 2)}

Instructions:
1. Extract and standardize the following information:
   - Title: Create a concise, descriptive title (max 100 chars)
   - Description: Rewrite in a neutral, factual tone (max 500 chars)
   - Price: Convert to a number, removing currency symbols and commas
   - Dates: Convert to YYYY-MM-DD format
   - Rooms/Bathrooms: Extract as numbers
   - Address: Parse into structured format
   - Amenities: Extract as an array of strings
   - Contact Method: Determine the primary contact method
   - Images: Extract all image URLs as an array

2. Data Cleaning Rules:
   - Remove personal information (phone numbers, emails, names)
   - Standardize abbreviations (e.g., "bdrm" → "bedroom")
   - Convert all prices to numbers
   - Normalize dates to YYYY-MM-DD format
   - Extract amenities from description if not explicitly listed
   - Ensure all URLs are absolute (add https:// if missing)

3. Validation Rules:
   - Price must be a positive number
   - Dates must be valid and in YYYY-MM-DD format
   - Room and bathroom counts must be non-negative numbers
   - Address must include city and state
   - At least one image URL must be present
   - Contact method must be one of: PHONE, EMAIL, TEXT, WHATSAPP, MESSENGER, OTHER

Return ONLY a JSON object with this EXACT structure:
{
  "id": "unique_id_based_on_url",
  "title": "2 Bedroom Apartment in Downtown Seattle",
  "description": "Modern apartment with updated amenities. Close to transit.",
  "address": {
    "street": "123 Main St",
    "city": "Seattle",
    "state": "WA",
    "postalCode": 98101,
    "country": "USA"
  },
  "price": 2000,
  "availableFrom": "2024-05-01",
  "availableTo": "2024-12-31",
  "rooms": 2,
  "bathrooms": 1,
  "amenities": ["washer", "dryer", "parking", "utilities"],
  "contactMethod": "EMAIL",
  "url": "https://www.example.com/listing/123",
  "images": ["https://www.example.com/image1.jpg"]
}

IMPORTANT:
- Return ONLY the JSON object, no explanations or additional text
- All fields must match the exact structure above
- Use "Not specified" for missing text fields
- Use null for missing numeric fields
- Use empty array [] for missing arrays
- Ensure the response is valid JSON that can be parsed directly
- If a field cannot be determined, use appropriate default values:
  * rooms: 1
  * bathrooms: 1
  * amenities: []
  * contactMethod: "OTHER"
  * images: []
`;
}
