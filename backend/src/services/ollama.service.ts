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
  try {
    const prompt = generateOllamaPrompt(raw);
    logger.info(`Processing listing with Ollama: ${raw.id || raw.external_id}`);
    
    // Log the prompt for debugging
    console.log("===== OLLAMA PROMPT =====");
    console.log(prompt);
    console.log("===== OLLAMA PROMPT END =====");

    const response = await axios.post(OLLAMA_API_URL, {
      model: "llama3.2:latest",
      prompt,
      stream: false,
    });

    if (response.data.error) {
      throw new Error(`Ollama API error: ${response.data.error}`);
    }

    const responseText = response.data.response || response.data.text;
    
    // Log the complete LLM output for debugging
    console.log("===== LLM OUTPUT START =====");
    console.log(responseText);
    console.log("===== LLM OUTPUT END =====");

    try {
      // Clean up the response to ensure valid JSON
      // Remove any non-JSON content that might be in the response
      const jsonMatch = responseText.match(/(\{[\s\S]*\})/);
      const cleanJsonStr = jsonMatch ? jsonMatch[0] : responseText;
      
      // Log the cleaned JSON string
      console.log("===== CLEANED JSON STRING =====");
      console.log(cleanJsonStr);
      console.log("===== CLEANED JSON STRING END =====");
      
      const transformedData = JSON.parse(cleanJsonStr);
      
      // Log the parsed object
      console.log("===== PARSED OBJECT =====");
      console.log(JSON.stringify(transformedData, null, 2));
      console.log("===== PARSED OBJECT END =====");
      
      // Validate the parsed data against the schema
      const validationResult = standardizedListingSchema.safeParse(transformedData);
      
      if (!validationResult.success) {
        // Log validation errors
        console.log("===== VALIDATION ERRORS =====");
        console.log(JSON.stringify(validationResult.error, null, 2));
        console.log("===== VALIDATION ERRORS END =====");
        
        // Handle validation errors by fixing common issues
        const fixedData = {
          id: transformedData.id || raw.id || raw.external_id || "unknown",
          title: transformedData.title || raw.title || "Rental listing",
          description: transformedData.description || raw.description || "No description provided",
          price: typeof transformedData.price === 'number' ? transformedData.price : 
                 parseInt(String(transformedData.price).replace(/\D/g, '')) || 0,
          availableFrom: transformedData.availableFrom || new Date().toISOString().split('T')[0],
          availableTo: transformedData.availableTo || 
                      new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          rooms: typeof transformedData.rooms === 'number' ? transformedData.rooms : 
                 parseInt(String(transformedData.rooms)) || 1,
          bathrooms: typeof transformedData.bathrooms === 'number' ? transformedData.bathrooms : 
                    parseFloat(String(transformedData.bathrooms)) || 1,
          amenities: Array.isArray(transformedData.amenities) ? transformedData.amenities : [],
          utilities: typeof transformedData.utilities === 'boolean' ? transformedData.utilities : 
                    /utilit(y|ies)\s+included|all\s+utilit/i.test(raw.description || "") || false,
          contactMethod: transformedData.contactMethod || "Not specified", // Always provide a string
          location: transformedData.location || raw.location || "Not specified",
          url: transformedData.url || raw.post_url || raw.url || "Not specified", // Always provide a string
          images: Array.isArray(transformedData.images) ? transformedData.images : 
                 (Array.isArray(raw.image_url) ? raw.image_url : [])
        };
        
        // Log the fixed data
        console.log("===== FIXED DATA =====");
        console.log(JSON.stringify(fixedData, null, 2));
        console.log("===== FIXED DATA END =====");

        return fixedData;
      }
      
      return validationResult.data;
    } catch (parseError: unknown) {
      logger.error("Failed to parse Ollama response:", responseText);
      console.error("Parse error:", parseError);
      // Fallback handling - create a standardized listing from raw data
      const fallbackListing = createFallbackListing(raw);
      
      // Log the fallback listing
      console.log("===== FALLBACK LISTING =====");
      console.log(JSON.stringify(fallbackListing, null, 2));
      console.log("===== FALLBACK LISTING END =====");
      
      return fallbackListing;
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
  const standardizedListings: StandardizedListing[] = [];

  // Process listings in batches
  for (let i = 0; i < rawListings.length; i += batchSize) {
    const batch = rawListings.slice(i, i + batchSize);
    
    // Process each listing in sequence to avoid overloading Ollama
    for (const listing of batch) {
      try {
        const standardized = await processListingWithOllama(listing);
        standardizedListings.push(standardized);
      } catch (error) {
        logger.error(`Error processing listing in batch: ${listing.id || listing.external_id}`, error);
        // Use fallback for this listing
        standardizedListings.push(createFallbackListing(listing));
      }
    }
  }

  return standardizedListings;
}