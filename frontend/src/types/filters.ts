// Types related to filtering and search functionality

import { ListingIntent, ListingSource } from "./listing";

export type City =
  | "Seattle"
  | "NYC"
  | "Austin"
  | "Dallas"
  | "Houston"
  | "SF"
  | "LA"
  | "Pittsburgh"
  | "Boston"
  | string; // Allow any string for search flexibility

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
  feedId: string;
  city: City;
  priceMin?: number;
  priceMax?: number;
  startDate?: string;
  endDate?: string;
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  keywords?: string;
  intent?: ListingIntent;
  source?: ListingSource;
  propertyType?: string | null;
  amenities?: string[] | null;
  minPrice?: number | null;
  maxPrice?: number | null;
}

export const BEDROOM_OPTIONS = ["1", "2", "3", "4+"];
export const BATHROOM_OPTIONS = ["1", "1.5", "2", "2+"];
