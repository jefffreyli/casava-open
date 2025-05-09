import { StandardizedListing } from "../types/listing.types";
import logger from "../utils/logger";
import axios from "axios";
import { z } from "zod";

const OLLAMA_API_URL =
  process.env.OLLAMA_API_URL || "http://localhost:11434/api/generate";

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
  contactMethod: z.string(),
  location: z.string(),
  url: z.string(),
  images: z.array(z.string()),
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
    throw error;
  }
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
