// frontend/src/hooks/useListings.ts
"use client";

import { useEffect, useMemo } from "react";
import { Listing, ListingIntent, ListingSource } from "@/types";

import useSWRInfinite, { SWRInfiniteKeyLoader } from "swr/infinite";
import { signOut } from "next-auth/react";
import { useBackendSession } from "@/contexts/BackendSessionContext";
import logger from "@/utils/logger";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

const PAGE_SIZE = 12;

interface PaginatedListingsResponse {
  listings: Listing[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
}

interface ApiError extends Error {
  status?: number;
  fileLineRef?: string;
  location?: string;
}

// This interface defines the structure of filters sent to the backend
export interface ServerSideFilterParams {
  feedId?: string | null;
  price_min?: number | null;
  price_max?: number | null;
  rooms?: number | null;
  bathrooms?: number | null;
  keywords?: string | null; // For general text search (title, description, city)
  location?: string | null; // Can be used specifically for city or broader location context
  availableFrom?: string | null; // YYYY-MM-DD
  availableTo?: string | null; // YYYY-MM-DD
  source?: ListingSource | null;
  intent?: ListingIntent | null;
  sortBy?: string | null; // e.g., 'date', 'price'
  sortOrder?: "asc" | "desc" | null; // Add sortOrder
  // amenities?: string[]; // Example for future server-side amenity filter
}

const fetcher = async (url: string): Promise<PaginatedListingsResponse> => {
  logger.debug(`[useListings fetcher] Fetching from URL: ${url}`);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    credentials: "include", // Essential for sending cookies to the backend
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({
      message: `HTTP error ${response.status} fetching listings.`,
    }));
    logger.error(
      `[useListings fetcher] Failed to fetch listings from ${url}. Status: ${response.status}`,
      errorBody
    );

    // Create error with backend error details
    const error = new Error(
      errorBody.error?.message ||
        errorBody.message ||
        `Failed to fetch listings: ${response.status} ${response.statusText}`
    ) as ApiError;
    error.status = response.status; // Attach status to error object for SWR

    // Attach file:line reference if available from backend
    if (errorBody.error?.fileLineRef) {
      error.fileLineRef = errorBody.error.fileLineRef;
    }
    if (errorBody.error?.location) {
      error.location = errorBody.error.location;
    }

    throw error;
  }

  const rawData: {
    listings: unknown[]; // Raw listings from backend
    totalCount: number;
    currentPage: number;
    pageSize: number;
  } = await response.json();

  // Map raw backend data to frontend Listing type
  const mappedListings: Listing[] = rawData.listings.map(
    (l: unknown): Listing => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const listing = l as any; // Cast to any for property access - raw backend data
      let priceStr: string;
      if (typeof listing.price === "string") {
        priceStr = listing.price;
      } else if (typeof listing.price === "number") {
        priceStr = listing.price > 0 ? `$${listing.price}` : "N/A";
      } else {
        priceStr = "N/A";
      }

      return {
        ...listing, // Spread raw listing data
        id: listing.id, // Ensure essential fields are explicitly mapped
        feedId: listing.feedId,
        title: listing.title || "Untitled Listing",
        description: listing.description,
        address: {
          // Ensure address object is correctly formed
          street: listing.addressStreet || "Not specified",
          city: listing.addressCity || "Unknown City",
          state: listing.addressState || "N/A",
          postalCode: Number(listing.addressPostalCode) || 0,
          country: listing.addressCountry || "USA",
        },
        price: priceStr,
        availableFrom: listing.availableFrom, // Expecting ISO string
        availableTo: listing.availableTo, // Expecting ISO string
        postTime: listing.postTime, // Expecting ISO string
        rooms: Number(listing.rooms) || undefined,
        bathrooms: Number(listing.bathrooms) || undefined,
        amenities: Array.isArray(listing.amenities) ? listing.amenities : [],
        images: Array.isArray(listing.images)
          ? listing.images
          : listing.imageUrl // Fallback for single imageUrl
          ? Array.isArray(listing.imageUrl)
            ? listing.imageUrl
            : [listing.imageUrl]
          : [],
        parking: listing.parking,
        genderPreference: listing.genderPreference,
        utilitiesIncluded: listing.utilitiesIncluded,
        contactInfo: listing.contactInfo,
        contactMethod: listing.contactMethod,
        securityDeposit: listing.securityDeposit,
        userName: listing.userName,
        postUrl: listing.postUrl || null, // Ensure postUrl is handled if missing
        intent: listing.intent as ListingIntent, // Cast to enum
        source: listing.source as ListingSource, // Cast to enum
        userId: listing.userId,
        // Ensure propertyType is mapped if it exists in your backend response, otherwise provide a default
        propertyType: listing.propertyType || listing.title || "Unknown Type",
        createdAt: listing.createdAt,
        updatedAt: listing.updatedAt,
      };
    }
  );

  logger.debug(
    `[useListings fetcher] Successfully fetched and mapped page with ${mappedListings.length} listings from ${url}. Total: ${rawData.totalCount}`
  );

  return {
    ...rawData,
    listings: mappedListings,
  };
};

// Pass the more specific ServerSideFilterParams type to useListings
export default function useListings(
  serverSideFilters: ServerSideFilterParams | null,
  feedsCacheKey: string | null
) {
  const { isBackendSessionReady, currentReadyBackendUserId } =
    useBackendSession();

  // Determine if the user's backend session is active and ready
  const activeBackendUserId = isBackendSessionReady
    ? currentReadyBackendUserId
    : null;

  const getKey: SWRInfiniteKeyLoader<PaginatedListingsResponse> = (
    pageIndex,
    previousPageData
  ) => {
    // Condition to prevent fetching: if session is not authenticated or backend session is not ready
    if (!activeBackendUserId || !isBackendSessionReady || !feedsCacheKey) {
      logger.debug(
        `[useListings getKey] Null key: Session/backend not ready or no feeds. FeedsKey: ${feedsCacheKey}`
      );
      return null;
    }

    // Condition to prevent fetching: if previous page had no listings (implies end of data)
    if (previousPageData && !previousPageData.listings.length) {
      logger.debug(
        "[useListings getKey] Null key: No more listings (previous page was empty)."
      );
      return null;
    }
    // Condition to prevent fetching: if previous page fetched less than page size (implies end of data)
    if (
      previousPageData &&
      previousPageData.listings.length <
        (previousPageData.pageSize || PAGE_SIZE)
    ) {
      logger.debug(
        "[useListings getKey] Null key: Fetched less than page size, likely end."
      );
      return null;
    }

    // Condition to prevent fetching: if serverSideFilters are not provided (should not happen if hook is used correctly)
    if (!serverSideFilters) {
      logger.error(
        "[useListings getKey] Null key: serverSideFilters is null or undefined."
      );
      return null;
    }

    const queryParams = new URLSearchParams();
    queryParams.append("page", (pageIndex + 1).toString());
    queryParams.append("pageSize", PAGE_SIZE.toString());

    // Append all active server-side filters to the query parameters
    for (const [key, value] of Object.entries(serverSideFilters)) {
      if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ""
      ) {
        // Ensure array values are handled if necessary, though current filters are mostly strings/numbers
        if (Array.isArray(value)) {
          value.forEach((item) => queryParams.append(key, String(item)));
        } else {
          queryParams.append(key, String(value));
        }
      }
    }

    // Append sortBy and sortOrder if they exist
    if (serverSideFilters.sortBy && serverSideFilters.sortOrder) {
      queryParams.append("sortBy", serverSideFilters.sortBy);
      queryParams.append("sortOrder", serverSideFilters.sortOrder);
    }

    const queryString = queryParams.toString();
    const baseUrl = `${API_BASE_URL}/listings`; // Ensure API_BASE_URL is correct
    const fullUrl = queryString ? `${baseUrl}?${queryString}` : baseUrl;
    logger.debug(
      `[useListings getKey] Page: ${pageIndex + 1}, URL: ${fullUrl}`
    );
    return fullUrl;
  };

  const {
    data: paginatedData,
    error,
    size, // Current number of pages fetched
    setSize, // Function to set the number of pages to fetch
    isLoading: swrIsLoading, // SWR's internal loading state
    isValidating, // SWR's validating state
    mutate, // SWR's mutate function for cache updates
  } = useSWRInfinite<PaginatedListingsResponse>(getKey, fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true, // Revalidate on reconnect
    dedupingInterval: 5000, // Deduplicate requests within 5 seconds
    initialSize: 1, // Fetch first page initially
    revalidateFirstPage: false, // Don't revalidate first page on arg change if other pages exist
    onError: (err: ApiError) => {
      logger.error("[useListings useSWRInfinite] SWR onError triggered:", err);
      if (err.status === 401 || err.status === 403) {
        // If auth error, sign out user
        signOut({ callbackUrl: "/signin?error=SessionExpiredOrInvalid" });
      }
    },
    shouldRetryOnError: (err: ApiError) => {
      // Only retry if not an auth error
      return err.status !== 401 && err.status !== 403;
    },
  });

  // Memoize the flattened list of listings from all fetched pages
  const listings = useMemo(
    () => (paginatedData ? paginatedData.flatMap((page) => page.listings) : []),
    [paginatedData]
  );

  // Get total count from the first page's data
  const totalCount = paginatedData?.[0]?.totalCount ?? 0;

  // Determine if initial data is loading (no data, no error, SWR is loading)
  const isLoadingInitial = !paginatedData && !error && swrIsLoading;

  // Determine if more data is being loaded (SWR is loading, and there's already some data)
  const isLoadingMore = !!(
    (
      swrIsLoading &&
      paginatedData &&
      paginatedData.length > 0 &&
      size > paginatedData.length
    ) // Check if SWR is trying to load a page not yet in `data`
  );

  // Determine if there are more listings to fetch from the server
  const hasMore = !!(
    listings &&
    totalCount > 0 &&
    listings.length < totalCount
  );

  // Overall loading state for the UI (considers session, backend readiness, and SWR loading)
  const isLoading =
    !activeBackendUserId || !isBackendSessionReady || isLoadingInitial; // SWR is in its initial loading phase

  // Effect to reset SWRInfinite's size (refetch from page 1) when serverSideFilters change
  // or when the active user changes.
  const serverSideFiltersString = JSON.stringify(serverSideFilters);
  useEffect(() => {
    if (activeBackendUserId && isBackendSessionReady && serverSideFilters) {
      logger.debug(
        "[useListings] Key dependencies changed, resetting SWRInfinite size to 1.",
        { filters: serverSideFilters, feedsCacheKey }
      );
      setSize(1);
    }
  }, [
    serverSideFiltersString,
    activeBackendUserId,
    isBackendSessionReady,
    feedsCacheKey,
    setSize,
    serverSideFilters,
  ]);

  return {
    listings,
    error,
    isLoading, // Overall loading state for UI
    isLoadingMore, // Specific state for loading subsequent pages
    totalCount,
    hasMore, // Whether more listings can be fetched from server
    size, // Current number of pages fetched by SWR
    setSize, // Function to trigger fetching more pages
    mutate, // SWR mutate function for manual cache updates/revalidation
    isValidating, // SWR validating state
  };
}
