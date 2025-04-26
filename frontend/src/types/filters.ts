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
