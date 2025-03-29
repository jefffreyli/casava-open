"use client";

import { useState, useEffect } from "react";
import { Listing, FilterValues, ListingIntent } from "@/types";

// Define the return type for the hook
interface UseListingsReturn {
  listings: Listing[];
  filteredListings: Listing[];
  isLoading: boolean;
  error: string | null;
  fetchListings: (forceRefresh?: boolean) => Promise<Listing[]>;
  filterListings: (filters: FilterValues, searchTerm?: string) => void;
  lastFetchTime: number;
  getTimeSinceLastFetch: () => string;
}

// CACHING LOGIC HERE
const LISTINGS_CACHE_KEY = "casava-listings-cache";
const CACHE_DURATION = 6 * 60 * 60 * 0; // 6 hours in milliseconds

interface CachedListingsData {
  timestamp: number;
  listings: Listing[];
}

export default function useListings(): UseListingsReturn {
  const [listings, setListings] = useState<Listing[]>([]);
  const [filteredListings, setFilteredListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchTime, setLastFetchTime] = useState<number>(0);

  // Check if cache is still valid
  const isCacheValid = () => {
    try {
      const cachedData = localStorage.getItem(LISTINGS_CACHE_KEY);
      console.log(cachedData);
      if (!cachedData) return false;

      const { timestamp } = JSON.parse(cachedData) as CachedListingsData;
      return Date.now() - timestamp < CACHE_DURATION;
    } catch (e) {
      console.error("Error checking cache validity:", e);
      return false;
    }
  };

  // Save listings to cache
  const saveToCache = (listingsData: Listing[]) => {
    try {
      const cacheData: CachedListingsData = {
        timestamp: Date.now(),
        listings: listingsData,
      };
      localStorage.setItem(LISTINGS_CACHE_KEY, JSON.stringify(cacheData));
      setLastFetchTime(cacheData.timestamp);
    } catch (e) {
      console.error("Error saving to cache:", e);
    }
  };

  // Get listings from cache
  const getFromCache = (): Listing[] | null => {
    try {
      const cachedData = localStorage.getItem(LISTINGS_CACHE_KEY);
      if (!cachedData) return null;

      const { listings, timestamp } = JSON.parse(
        cachedData
      ) as CachedListingsData;
      setLastFetchTime(timestamp);
      return listings;
    } catch (e) {
      console.error("Error getting from cache:", e);
      return null;
    }
  };

  // Fetch listings from API
  const fetchListings = async (forceRefresh = false): Promise<Listing[]> => {
    setIsLoading(true);
    setError(null);

    try {
      // Check cache first if not forcing refresh
      if (!forceRefresh && isCacheValid()) {
        console.log("Using cached listings");
        const cachedListings = getFromCache();
        if (cachedListings) {
          setListings(cachedListings);
          setFilteredListings(cachedListings);
          setIsLoading(false);
          return cachedListings;
        }
      }

      // Cache is invalid or forceRefresh is true, fetch from API
      console.log("Fetching fresh listings from API");
      const cacheControl = forceRefresh ? "no-cache" : "default";

      const response = await fetch("/api/listings", {
        cache: cacheControl as RequestCache,
        next: { revalidate: forceRefresh ? 0 : CACHE_DURATION / 1000 },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch listings: ${response.status}`);
      }

      const data = await response.json();

      // Set default intent for backward compatibility
      const processedData = data.map((listing: Listing) => {
        if (!listing.intent) {
          // If intent isn't set, use property_type to make a good guess
          if (listing.property_type.includes("Wanted")) {
            return { ...listing, intent: ListingIntent.LOOKING };
          } else {
            return { ...listing, intent: ListingIntent.OFFERING };
          }
        }
        return listing;
      });

      // Save to cache and update state
      saveToCache(processedData);
      setListings(processedData);
      setFilteredListings(processedData);
      return processedData;
    } catch (err) {
      console.error("Error fetching listings:", err);
      setError("Failed to load listings. Please try again later.");
      return [];
    } finally {
      setIsLoading(false);
    }
  };

  // Filter listings based on criteria
  const filterListings = (
    filters: FilterValues,
    searchTerm: string = ""
  ): void => {
    setIsLoading(true);

    // Simulate API request delay
    setTimeout(() => {
      const filtered = listings.filter((listing) => {
        // Filter by intent
        if (filters.intent && listing.intent !== filters.intent) {
          return false;
        }

        // Filter by city
        if (
          filters.city &&
          listing.location &&
          !listing.location.includes(filters.city)
        ) {
          return false;
        }

        // Filter by price
        if (typeof listing.price === "number") {
          if (
            listing.price < filters.priceMin ||
            listing.price > filters.priceMax
          ) {
            return false;
          }
        }

        // Filter by dates
        if (filters.startDate && filters.endDate) {
          const listingStart = new Date(listing.available_from);
          const listingEnd = new Date(listing.available_until);
          const filterStart = new Date(filters.startDate);
          const filterEnd = new Date(filters.endDate);

          // Check if date ranges overlap
          if (listingEnd < filterStart || listingStart > filterEnd) {
            return false;
          }
        }

        // Filter by bedrooms
        if (filters.bedrooms && listing.bedrooms) {
          if (filters.bedrooms === "4+") {
            if (listing.bedrooms < 4) return false;
          } else if (listing.bedrooms.toString() !== filters.bedrooms) {
            return false;
          }
        }

        // Filter by bathrooms
        if (filters.bathrooms && listing.bathrooms) {
          if (filters.bathrooms === "2+") {
            if (listing.bathrooms < 2) return false;
          } else if (listing.bathrooms.toString() !== filters.bathrooms) {
            return false;
          }
        }

        // Filter by keywords
        if (filters.keywords && listing.description) {
          const keywords = filters.keywords.toLowerCase().split(/\s*,\s*/);
          const matches = keywords.some((keyword) =>
            listing.description?.toLowerCase().includes(keyword)
          );
          if (!matches) return false;
        }

        // Filter by search term
        if (searchTerm) {
          const searchLower = searchTerm.toLowerCase();
          const inLocation = listing.location
            .toLowerCase()
            .includes(searchLower);
          const inDescription =
            listing.description?.toLowerCase().includes(searchLower) || false;
          const inPropertyType = listing.property_type
            .toLowerCase()
            .includes(searchLower);

          if (!inLocation && !inDescription && !inPropertyType) {
            return false;
          }
        }

        return true;
      });

      setFilteredListings(filtered);
      setIsLoading(false);
    }, 500);
  };

  // Get time since last fetch in human-readable format
  const getTimeSinceLastFetch = (): string => {
    if (!lastFetchTime) return "Never";

    const elapsed = Date.now() - lastFetchTime;
    const minutes = Math.floor(elapsed / 60000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;

    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? "" : "s"} ago`;
  };

  // Initial fetch of listings
  useEffect(() => {
    fetchListings();
  }, []);

  return {
    listings,
    filteredListings,
    isLoading,
    error,
    fetchListings,
    filterListings,
    lastFetchTime,
    getTimeSinceLastFetch,
  };
}
