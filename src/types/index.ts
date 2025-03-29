// src/types/index.ts

// Shared types for the application

export enum ListingIntent {
  OFFERING = "OFFERING",
  LOOKING = "LOOKING",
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
  intent: ListingIntent; // New field to track if the listing is offering or looking for housing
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
  intent?: ListingIntent; // Add intent to filter values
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
