// backend/src/services/housing-filter.ts
import { StandardizedListing, ListingIntent, ListingSource } from "../types/listing.types.js";
import logger from "../utils/logger.js";

/**
 * Determines if a listing is a relevant housing sublet listing
 * Only keeps listings that are offering a place for rent (sublet)
 * Filters out:
 * - Non-housing posts (items for sale, events, etc.)
 * - Posts where people are looking for roommates
 * - Posts where people are looking for sublets
 * 
 * @param listing The standardized listing to check
 * @returns boolean indicating if the listing is a relevant housing sublet listing
 */
export function isRelevantHousingListing(listing: StandardizedListing): boolean {
  // Initialize score
  let relevanceScore = 0;
  const RELEVANCE_THRESHOLD = 3; // Minimum score to be considered relevant
  
  // Normalize text for case-insensitive matching
  const title = listing.title.toLowerCase();
  const description = listing.description.toLowerCase();
  const combinedText = `${title} ${description}`;
  
  // First, check if this is a "LOOKING" post - we want to filter these out
  if (listing.intent === ListingIntent.LOOKING) {
    logger.debug(
      `[HousingFilter] Filtering out listing with LOOKING intent: "${listing.title}" (ID: ${listing.sourceId})`
    );
    return false;
  }
  
  // Check for phrases indicating someone looking for a roommate
  const lookingForRoommateKeywords = [
    'looking for roommate', 'need roommate', 'seeking roommate', 
    'roommate wanted', 'roommate needed', 'need a roommate',
    'looking for a roommate', 'searching for roommate', 
    'roommate search', 'find roommate', 'roommate finder'
  ];
  
  for (const keyword of lookingForRoommateKeywords) {
    if (combinedText.includes(keyword)) {
      logger.debug(
        `[HousingFilter] Filtering out roommate-seeking listing: "${listing.title}" (ID: ${listing.sourceId})`
      );
      return false;
    }
  }
  
  // 1. Check title and description for relevant housing keywords
  const housingKeywords = [
    'apartment', 'apt', 'condo', 'house', 'room', 'bedroom', 'bath', 
    'rent', 'rental', 'lease', 'sublet', 'sublease', 'housing', 
    'furnished', 'utilities', 'studio', 'flat', 'unit'
  ];
  
  const nonHousingKeywords = [
    'selling', 'for sale', 'brand new', 'never used', 'retail', 'worth',
    'perfume', 'car', 'vehicle', 'shoes', 'shirt', 'clothing', 'electronics',
    'iphone', 'laptop', 'computer', 'tv', 'television', 'furniture only',
    'selling furniture', 'concert', 'ticket', 'tickets', 'event'
  ];
  
  // Add points for housing-related terms
  for (const keyword of housingKeywords) {
    if (combinedText.includes(keyword)) {
      relevanceScore += 1;
      // Only count each category once to prevent overweighting
      break;
    }
  }
  
  // Check for specific housing phrases that are strong indicators of sublet offerings
  const strongHousingPhrases = [
    'for rent', 'available for rent', 'month lease',
    'security deposit', 'first and last', 'utilities included',
    'move in date', 'square feet', 'per month', 'available now',
    'available for sublet', 'sublet available', 'room available'
  ];
  
  for (const phrase of strongHousingPhrases) {
    if (combinedText.includes(phrase)) {
      relevanceScore += 2; // These are stronger indicators
      break;
    }
  }
  
  // Subtract points for non-housing terms
  for (const keyword of nonHousingKeywords) {
    if (combinedText.includes(keyword)) {
      relevanceScore -= 2;
      // Only count each category once
      break;
    }
  }
  
  // 2. Check price reasonability
  // Housing typically costs between $400-$10,000 per month
  // Very low prices likely indicate item sales
  if (listing.price > 0) {
    if (listing.price >= 400 && listing.price <= 10000) {
      relevanceScore += 2; // Strong indicator of housing
    } else if (listing.price < 100) {
      relevanceScore -= 2; // Likely an item for sale
    }
  }
  
  // 3. Check for housing-specific details
  if (listing.rooms > 0) {
    relevanceScore += 1;
  }
  if (listing.bathrooms > 0) {
    relevanceScore += 1;
  }
  
  // Check amenities for housing-specific terms
  const housingAmenities = [
    'furnished', 'utilities included', 'laundry', 'washer', 'dryer',
    'dishwasher', 'parking', 'garage', 'gym', 'pool', 'pet friendly',
    'air conditioning', 'heating', 'balcony', 'patio', 'yard'
  ];
  
  for (const amenity of housingAmenities) {
    if (listing.amenities.some(a => a.toLowerCase().includes(amenity))) {
      relevanceScore += 1;
      break; // Only count amenities once
    }
  }
  
  // 4. Check image count
  // Housing listings typically have multiple images
  if (listing.images && listing.images.length > 2) {
    relevanceScore += 1;
  }
  
  // 5. Check for address information
  if (listing.address && listing.address.street && listing.address.street !== "Not specified") {
    relevanceScore += 1;
  }
  
  // Log the relevance score for debugging
  logger.debug(
    `[HousingFilter] Listing relevance check: "${listing.title}" (ID: ${listing.sourceId}) - Score: ${relevanceScore}`
  );
  
  // Return true if score is above threshold
  return relevanceScore >= RELEVANCE_THRESHOLD;
}
