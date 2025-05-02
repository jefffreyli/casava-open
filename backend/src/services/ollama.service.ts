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
  try {
    const prompt = generateOllamaPrompt(raw);
    console.log("Prompt:", prompt);

    const response = await axios.post(OLLAMA_API_URL, {
      model: "llama3.2:latest",
      prompt,
      stream: false,
    });

    if (response.data.error) {
      throw new Error(`Ollama API error: ${response.data.error}`);
    }

    const responseText = response.data.response || response.data.text;

    try {
      const transformedData = JSON.parse(responseText);
      return transformedData;
    } catch (parseError: unknown) {
      console.error("Failed to parse Ollama response:", responseText);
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
  const standardizedListings: StandardizedListing[] = [];

  // Process listings in batches
  for (let i = 0; i < rawListings.length; i += batchSize) {
    const batch = rawListings.slice(i, i + batchSize);
    const batchPrompts = batch.map((listing) => generateOllamaPrompt(listing));

    try {
      // Process each batch in parallel
      const batchResponses = await Promise.all(
        batchPrompts.map((prompt) =>
          axios.post(OLLAMA_API_URL, {
            model: "llama3.2:latest",
            prompt,
            stream: false,
          })
        )
      );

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
        } catch (parseError: unknown) {
          logger.error(
            "Failed to parse Ollama response in batch:",
            responseText
          );
          continue;
        }
      }
    } catch (error) {
      logger.error("Error processing batch with Ollama:", error);
      continue;
    }
  }

  return standardizedListings;
}

/**
 * Generate a prompt for the Ollama API to standardize a listing
 * @param raw - The raw listing data returned by the scraper endpoint (JSON)
 * @returns The prompt for the Ollama API
 */
function generateOllamaPrompt(raw: any): string {
  return `
Extract and transform the following sublet listing information from the raw json data:

${JSON.stringify(raw)}

Please transform this raw json data into a standardized listing by:
1. Extracting only factual information (dates, location, amenities, price)
2. Removing personal contact details while preserving necessary communication methods
3. Rephrasing the description to avoid copyright issues
4. Organizing information into clear sections (property details, lease terms, amenities)
5. Standardizing any abbreviations
6. Maintaining only factual information, not copying creative expressions
7. Converting price strings to numbers
8. Extracting dates in YYYY-MM-DD format
9. Identifying room and bathroom counts
10. Listing amenities and utilities

If there is no information about that field, just return a string with value "Not specified" for that field.

Return ONLY a JSON object with this EXACT structure (example values shown):
{
  "id": "123",
  "title": "2 Bedroom Apartment in Downtown",
  "description": "Modern apartment with updated amenities. Close to transit.",
  "price": 2000,
  "availableFrom": "2024-05-01",
  "availableTo": "2024-12-31",
  "rooms": 2,
  "bathrooms": 1,
  "amenities": ["washer", "dryer", "parking"],
  "utilities": true,
  "contactMethod": "Email",
  "url": "https://www.example.com/listing/123",
  "images": ["https://www.example.com/image1.jpg", "https://www.example.com/image2.jpg"],
  "location": "Downtown"
}

IMPORTANT: Return ONLY the JSON object. Do not include any JavaScript code, functions, or explanations. The response must be a valid JSON object that can be parsed directly.
`;
}
