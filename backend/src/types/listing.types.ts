/**
 * Listing type definitions.
 * Contains interfaces and types for listing entities.
 * Defines shapes for request/response objects and database models.
 *
 * Types defined:
 * - Listing: Base listing interface
 * - CreateListingDto: Request body for listing creation
 * - UpdateListingDto: Request body for listing updates
 * - ListingResponse: Formatted listing response
 * - ListingFilters: Query parameters for listing filtering
 */

// Enumerate the possible listing sources
export enum ListingSource {
  FACEBOOK = "facebook",
  CRAIGSLIST = "craigslist",
}

// Enumerate the possible listing intents
export enum ListingIntent {
  OFFERING = "OFFERING",
  LOOKING = "LOOKING",
}

// Base interface for a listing
export interface Listing {
  id: string;
  price: string;
  price_negotiable?: boolean;
  property_type: string;
  bedrooms?: number;
  bathrooms?: number;
  location: string;
  available_from: string;
  available_until: string;
  utilities_included?: boolean;
  parking?: boolean;
  gender_preference?: string;
  post_time: string;
  post_url: string;
  image_url: string[];
  description?: string;
  contact_info?: string;
  security_deposit?: string;
  user_name?: string;
  source: ListingSource;
  intent: ListingIntent;
  attachments?: any;
  title?: string;
  created_at: Date;
  updated_at: Date;
  external_id?: string;
  safety_score?: number;
}

// Data transfer object for creating a listing
export interface ListingCreateDTO {
  price: string;
  price_negotiable?: boolean;
  property_type: string;
  bedrooms?: number;
  bathrooms?: number;
  location: string;
  available_from: string;
  available_until: string;
  utilities_included?: boolean;
  parking?: boolean;
  gender_preference?: string;
  post_time: string;
  post_url: string;
  image_url: string[];
  description?: string;
  contact_info?: string;
  security_deposit?: string;
  user_name?: string;
  source?: ListingSource;
  intent?: ListingIntent;
  attachments?: any;
  title?: string;
  external_id?: string;
}

// Data transfer object for updating a listing
export interface ListingUpdateDTO {
  price?: string;
  price_negotiable?: boolean;
  property_type?: string;
  bedrooms?: number;
  bathrooms?: number;
  location?: string;
  available_from?: string;
  available_until?: string;
  utilities_included?: boolean;
  parking?: boolean;
  gender_preference?: string;
  image_url?: string[];
  description?: string;
  contact_info?: string;
  security_deposit?: string;
  user_name?: string;
  safety_score?: number;
}

// Interface for filtering listings
export interface ListingFilters {
  price_min?: string;
  price_max?: string;
  property_type?: string;
  bedrooms?: number;
  bathrooms?: number;
  location?: string;
  available_from?: string;
  available_until?: string;
  utilities_included?: boolean;
  parking?: boolean;
  source?: ListingSource;
  intent?: ListingIntent;
}

export interface FacebookListing extends Listing {
  source: ListingSource.FACEBOOK;
}

// Type for Craigslist-specific listings
export interface CraigslistListing extends Listing {
  source: ListingSource.CRAIGSLIST;
  title: string; // Craigslist listings always have a title
}

// Original Facebook API response format
export interface FacebookPost {
  facebookUrl: string;
  id: string;
  feedbackId: string;
  user: {
    id: string;
    name: string;
    profileUrl?: string;
    profilePic?: string;
  };
  date: string;
  time?: string;
  url: string;
  text: string;
  attachments?: Array<{
    __typename?: string;
    photo_image?: {
      uri: string;
      height: number;
      width: number;
    };
    url?: string;
    id?: string;
    thumbnail?: string;
    image?: {
      uri: string;
      height: number;
      width: number;
    };
  }>;
  likesCount?: number;
  commentsCount?: number;
}

// Craigslist API response format
export interface CraigslistPost {
  id: string;
  url: string;
  title: string;
  datetime: string;
  location: string;
  category: string;
  price: string;
  label: string;
  longitude?: string;
  latitude?: string;
  mapAccuracy?: string;
  post: string;
  notices?: string[];
  pics?: string[];
  amenities?: string[];
  bedrooms?: string;
  bathrooms?: string;
  space?: string;
  availableFrom?: string;
  rentPeriod?: string;
  phoneNumbers?: string[];
  address?: {
    postalCode: string;
    street: string;
    city: string;
    region: string;
    country: string;
  };
}

export interface StandardizedListing {
  id: string;
  title: string;
  description: string;
  price: number;
  availableFrom: string;
  availableTo: string;
  rooms: number;
  bathrooms: number;
  amenities: string[];
  utilities: boolean;
  contactMethod?: string; // Make optional
  location: string;
  url?: string; // Make optional
  images?: string[]; // Make optional
}
