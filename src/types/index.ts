// Shared types for the application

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
  utilities_included?: boolean;
  parking?: boolean | string;
  gender_preference?: string;
  post_time: string;
  post_url: string;
  image_url?: string;
  description?: string;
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
  city: City; // Changed from string to City type
  priceMin: number;
  priceMax: number;
  startDate: string;
  endDate: string;
  bedrooms: string;
  bathrooms: string;
  keywords: string;
}

export const BEDROOM_OPTIONS = ["1", "2", "3", "4+"];
export const BATHROOM_OPTIONS = ["1", "1.5", "2", "2+"];
