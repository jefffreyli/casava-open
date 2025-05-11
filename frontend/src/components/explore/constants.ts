import { City } from "@/types/filters";

export const DEFAULT_FILTERS = {
  city: "Seattle" as City,
  priceMin: 500,
  priceMax: 3000,
  startDate: "",
  endDate: "",
  bedrooms: "",
  bathrooms: "",
  keywords: "",
  propertyType: null,
  amenities: null,
  minPrice: null,
  maxPrice: null,
};

export const PROPERTY_TYPES = ["House", "Apartment", "Condo", "Townhouse"];

export const AMENITIES = [
  "Parking",
  "Pool",
  "Gym",
  "Pet Friendly",
  "Washer/Dryer",
  "Dishwasher",
];
