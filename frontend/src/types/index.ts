// src/types/index.ts

// Shared types for the application

export enum ListingIntent {
  OFFERING = "OFFERING",
  LOOKING = "LOOKING",
}

export enum ListingSource {
  FACEBOOK = "facebook",
  CRAIGSLIST = "craigslist",
}

export interface Listing {
  id: string;
  price: string | number;
  price_negotiable?: boolean;
  property_type: string;
  bedrooms?: number;
  bathrooms?: number;
  location: string;
  available_from: string;
  available_until: string;
  utilities_included?: boolean | string;
  parking?: boolean | string;
  gender_preference?: string;
  post_time: string;
  post_url: string;
  image_url?: string | string[];
  description?: string;
  contact_info?: string;
  security_deposit?: string;
  user_name?: string;
  post_id?: string;
  intent: ListingIntent;
  source?: ListingSource; // Track source platform
  title?: string; // Added for Craigslist listings which have titles
  // Added to support direct access to original Facebook attachments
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
}

// Type for Facebook-specific listings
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

// Define City as a union type of specific city names
export type City =
  | "Seattle"
  | "NYC"
  | "Austin"
  | "Dallas"
  | "Houston"
  | "SF"
  | "LA"
  | "Pittsburgh"
  | "Boston";

export const CITIES: City[] = [
  "Seattle",
  "NYC",
  "Austin",
  "Dallas",
  "Houston",
  "SF",
  "LA",
  "Pittsburgh",
  "Boston",
];

export interface FilterValues {
  city: City;
  priceMin: number;
  priceMax: number;
  startDate: string;
  endDate: string;
  bedrooms: string;
  bathrooms: string;
  keywords: string;
  intent?: ListingIntent;
  source?: ListingSource;
}

export const BEDROOM_OPTIONS = ["1", "2", "3", "4+"];
export const BATHROOM_OPTIONS = ["1", "1.5", "2", "2+"];

// NLP Model response
export interface ProcessedListing {
  success: boolean;
  data?: Listing;
  rawText: string;
  error?: string;
}

// Stats for reporting
export interface ListingStats {
  totalCount: number;
  facebookCount: number;
  craigslistCount: number;
  offeringCount: number;
  lookingCount: number;
}

// Re-export all types from their respective files

export * from "./listing";
export * from "./filters";
