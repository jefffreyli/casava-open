// frontend/src/types/listing.ts
export enum ListingIntent {
  OFFERING = "OFFERING",
  LOOKING = "LOOKING",
}

export enum ListingSource {
  FACEBOOK = "facebook",
  FACEBOOK_APIFY = "facebook-apify",
  CRAIGSLIST = "craigslist",
  AIRBNB = "airbnb",
  REDNOTE = "rednote",
  FURNISHEDFINDER = "furnishedfinder",
}

export enum ContactMethod {
  PHONE = "PHONE",
  EMAIL = "EMAIL",
  TEXT = "TEXT",
  WHATSAPP = "WHATSAPP",
  MESSENGER = "MESSENGER",
  OTHER = "OTHER",
}

export interface Address {
  street: string;
  city: string;
  state: string;
  postalCode: number;
  country: string;
}

export interface Listing {
  id: string; // Primary unique ID (maps to Prisma 'id')
  casavaId?: string; // From Prisma 'casavaId'
  sourceId?: string; // Identifier from the original source platform or Source table
  feedId: string; // From Prisma 'feedId', essential for filtering

  title: string;
  description?: string;

  address: Address;

  price: string;
  priceNegotiable?: boolean;

  availableFrom: string; // ISO Date string (e.g., "2023-10-26")
  availableTo: string; // ISO Date string
  postTime: string; // ISO Date string or relative time string

  rooms?: number;
  bathrooms?: number;

  amenities: string[];
  images?: string[]; // This should be used for multiple images if 'imageUrl' is single

  parking?: boolean | string;
  genderPreference?: string;
  utilitiesIncluded?: boolean | string;

  contactInfo?: string;
  contactMethod?: ContactMethod;
  securityDeposit?: string;
  userName?: string;

  postUrl: string;
  intent: ListingIntent;
  source?: ListingSource;

  userId?: string;
  postId?: string; // e.g. Facebook post ID
  attachments?: Array<unknown>; // For Facebook attachments
  imageUrl?: string | string[]; // Keep for potential single image from some sources, prefer 'images'

  createdAt: string; // Added: When Casava first recorded it
  updatedAt: string; // Added: When Casava last updated its record
}

// Extended interface for listings that include pinning information
export interface PinnedListing extends Listing {
  pinRank: number;
}

// Type for search metadata
export interface SearchMetadata {
  totalFound: number;
  searchQuery: string;
  appliedFilters: unknown;
}
