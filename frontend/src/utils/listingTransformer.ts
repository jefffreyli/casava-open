import { Listing } from "@/types";

// Backend listing format (StandardizedListing)
export interface BackendListing {
  casavaId: string;
  title: string;
  description: string;
  price: string;
  rooms: number;
  bathrooms: number;
  address: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
  };
  amenities: string[];
  images: string[];
  availableFrom: string;
  availableTo: string;
  contact: {
    phone: string;
    email: string;
  };
  url: string;
  source: string;
  feedId: string;
  parking?: boolean | string;
  genderPreference?: string;
  dateAdded: Date;
  lastUpdated: Date;
}

/**
 * Convert backend listing format to frontend listing format
 */
export function transformBackendToFrontend(backendListing: BackendListing): Listing {
  return {
    id: backendListing.casavaId,
    casavaId: backendListing.casavaId,
    feedId: backendListing.feedId,
    title: backendListing.title,
    description: backendListing.description,
    address: {
      street: backendListing.address.street,
      city: backendListing.address.city,
      state: backendListing.address.state,
      postalCode: parseInt(backendListing.address.postalCode) || 0,
      country: "USA", // Default for now
    },
    price: backendListing.price,
    availableFrom: backendListing.availableFrom,
    availableTo: backendListing.availableTo,
    postTime: backendListing.dateAdded.toISOString(),
    rooms: backendListing.rooms,
    bathrooms: backendListing.bathrooms,
    amenities: backendListing.amenities || [],
    images: backendListing.images || [],
    parking: backendListing.parking,
    genderPreference: backendListing.genderPreference,
    contactInfo: backendListing.contact.phone || backendListing.contact.email,
    postUrl: backendListing.url,
    intent: "OFFERING" as any, // Default assumption
    source: backendListing.source as any,
    createdAt: backendListing.dateAdded.toISOString(),
    updatedAt: backendListing.lastUpdated.toISOString(),
  };
}

/**
 * Convert frontend preferences to backend UserPreferences format
 */
export function transformPreferencesToBackend(preferences: any) {
  return {
    budget: {
      min: preferences.budget?.min || 0,
      max: preferences.budget?.max || 10000,
    },
    bedrooms: preferences.bedrooms || 1,
    bathrooms: preferences.bathrooms || 1,
    city: preferences.city || "",
    lifestyle: preferences.lifestyle || [],
    priorities: preferences.priorities || [],
    move_in_date: preferences.move_in_date,
    duration: preferences.duration,
    additional_requirements: preferences.additional_requirements,
  };
}